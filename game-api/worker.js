/* 히어로 탐험대 API — game.todayhero.co.kr/api/*
   회원가입·로그인, 캐릭터 저장 올리기, 아이 사진으로 주인공 그림 그리기(Gemini).
   게임 파일(hero-adventure/)은 정적으로 나가고, /api/* 만 이 Worker 를 거친다 (wrangler.jsonc).

   - 비밀번호: 브라우저가 PBKDF2 로 늘인 값을 보내고, 여기서는 소금을 쳐 SHA-256 으로 한 번 더 감싸 둔다.
   - 사진: 그림을 그릴 때 Gemini 로 넘기기만 하고 어디에도 저장하지 않는다. 저장하는 것은 다 그린 그림뿐.
   - 그림 주문(/api/art)은 정해진 종류만 받는다. 글(프롬프트)은 모두 이 파일에 있고 밖에서 못 바꾼다.
   - 돈이 드는 일이라 계정마다 하루·전체 장수, 서비스 전체 하루 장수를 막아 둔다 (wrangler.jsonc 의 vars). */

import { GIFTS } from './gift_codes.js';

const DAY = 86400000;
const SESSION_DAYS = 400;
const MAX_HEROES = 5;
const MAX_SAVE = 300 * 1024, MAX_ART = 900 * 1024, MAX_REQ = 4 * 1024 * 1024, MAX_ART_ROWS = 90;
const HERO_ID = /^p[a-z0-9]{1,24}$/;
const ART_ID = /^(sheet|hero_[a-z0-9_]{1,24}|cut_[a-z0-9_]{1,30})$/;
const MIME = ['image/webp', 'image/png', 'image/jpeg'];

const json = (data, status = 200, headers = {}) => new Response(typeof data === 'string' ? data : JSON.stringify(data), {
  status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, headers),
});
const fail = (status, error, message) => json({ error, message }, status);
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
const sha = async (text) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
const rand = (n) => hex(crypto.getRandomValues(new Uint8Array(n)));
const dayKey = (t = Date.now()) => new Date(t + 9 * 3600000).toISOString().slice(0, 10); // 한국 날짜
const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : d; };

// ── 세기 ──
async function bump(env, k, ttl) {
  const row = await env.DB.prepare('INSERT INTO counters (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n')
    .bind(k, Date.now() + ttl).first();
  return row ? row.n : 1;
}
async function count(env, keys) {
  const { results } = await env.DB.prepare(`SELECT k, n FROM counters WHERE k IN (${keys.map(() => '?').join(',')})`).bind(...keys).all();
  const m = {};
  results.forEach((r) => { m[r.k] = r.n; });
  return keys.map((k) => m[k] || 0);
}

// ── 로그인 ──
const cookieOf = (req) => { const m = /(?:^|;\s*)hs=([0-9a-f]{64})/.exec(req.headers.get('cookie') || ''); return m ? m[1] : ''; };
const setCookie = (token, age) => `hs=${token}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
async function whoami(req, env) {
  const token = cookieOf(req);
  if (!token) return null;
  const row = await env.DB.prepare("SELECT u.id, u.login, u.gen_total, u.premium, u.sheets, u.sheet_tries, u.provider, u.label, u.verified_at, u.need_verify, (u.hash = '-') AS nopw, s.created FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token = ?1")
    .bind(await sha(token)).first();
  if (!row || Date.now() - row.created > SESSION_DAYS * DAY) return null;
  return row;
}
async function openSession(env, userId, how) {
  const token = rand(32);
  await env.DB.prepare('INSERT INTO sessions (token, user_id, created) VALUES (?1, ?2, ?3)').bind(await sha(token), userId, Date.now()).run();
  await logAccess(env, userId, how);
  return setCookie(token, SESSION_DAYS * 86400);
}
// 사진으로 그리는 캐릭터(기준 그림)는 한 명까지 무료, 그 뒤로는 결제 회원(users.premium)만. 잘못 그려질 때를 생각해 몇 번은 다시 그려 볼 수 있다.
const FREE_SHEETS = 1, FREE_SHEET_TRIES = 4;
const limits = (env, user) => ({ day: num(env.DAY_USER, 40), total: user && user.premium ? num(env.TOTAL_PREMIUM, 600) : num(env.TOTAL_USER, 50), all: num(env.DAY_GLOBAL, 200) });
// 그림 원가를 조절하는 두 스위치 (wrangler.jsonc). 둘 다 기본은 "지금처럼 누구나".
//   PHOTO_FREE "0": 사진 캐릭터(기준 그림)는 결제 회원·이용권이 있는 계정만 / KEY_CUTS "paid": 1화의 핵심 장면 그림도 그 계정만(다른 계정은 합성 장면으로 본다)
const photoFree = (env) => env.PHOTO_FREE !== '0', cutsFree = (env) => env.KEY_CUTS !== 'paid';
async function paidUser(env, user) { return !!user.premium || ((await payRow(env, user.id)).premium_until || 0) > Date.now(); }
/** 이 계정이 사진으로 그릴 수 있는 캐릭터 수: 무료 1명, 이용권이 있으면 PASS_SHEETS(기본 3)명, 직접 켠 결제 회원은 제한 없음(그림 수 한도만) */
const sheetMax = (env, user, pass) => (user.premium ? 9999 : pass ? Math.max(FREE_SHEETS, num(env.PASS_SHEETS, 3)) : FREE_SHEETS);
async function quota(env, user) {
  const L = limits(env, user), d = dayKey();
  const [mine, all] = await count(env, [`g:${user.id}:${d}`, `g:all:${d}`]);
  return { day: mine, dayMax: L.day, total: user.gen_total, totalMax: L.total, busy: all >= L.all };
}
// 본인인증 스위치 (wrangler.jsonc 의 IDENTITY_REQUIRED). 꺼져 있으면 아무것도 달라지지 않는다.
// 켜면: 그 뒤에 가입한 계정(need_verify)은 본인인증을 마쳐야 쓸 수 있고, 그전에 가입한 계정은 놀이는 그대로 하되 결제 전에 인증한다.
const idOn = (env) => env.IDENTITY_REQUIRED === '1';
const idvOf = (env, user) => ({ required: idOn(env), verified: !!user.verified_at, must: idOn(env) && !!user.need_verify && !user.verified_at });
/** 로그인한 사람의 계정·캐릭터·그림 한도 */
async function me(env, user, headers) {
  if (!user) return json({ user: null }, 200, headers);
  const { results } = await env.DB.prepare('SELECT id, data, updated FROM heroes WHERE user_id = ?1 ORDER BY updated').bind(user.id).all();
  const heroes = results.map((r) => `{"id":${JSON.stringify(r.id)},"t":${r.updated},"data":${r.data}}`).join(',');
  const pay = await payRow(env, user.id);
  return json(`{"user":{"login":${JSON.stringify(user.login)},"label":${JSON.stringify(user.label || '')},"social":${JSON.stringify(user.provider || '')},"nopw":${!!user.nopw},"idv":${JSON.stringify(idvOf(env, user))},"premium":${!!user.premium},"cuts":${cutsFree(env) || !!user.premium || (pay.premium_until || 0) > Date.now()},"sheets":${user.sheets || 0},"sheetMax":${sheetMax(env, user, (pay.premium_until || 0) > Date.now())},"paid":${await paidOf(env, user.id)},"pin":${!!pay.pin},"pass":${pay.premium_until || 0},"mail":${await mailUnread(env, user.id)},"mailOff":${await mailOffOf(env, user.id)}},"time":${JSON.stringify(await timeInfo(env, user.id))},"quota":${JSON.stringify(await quota(env, user))},"heroes":[${heroes}]}`, 200, headers);
}

// ── 충전한 별 (star_ledger) ──
// 돈을 내고 받은 별만 적는 장부. 한 줄이 한 번의 일이고 고치거나 지우지 않는다. 남은 별은 그 계정의 amount 합이다.
// 놀아서 모은 별은 게임 저장 안에 그대로 있고, 게임은 모은 별을 먼저 쓰고 모자란 만큼만 여기서 쓴다.
// 표가 아직 없는 DB(migrations/0002 적용 전)에서는 충전 별이 0 인 것으로 보고, 쓰기·충전은 'off' 로 답한다.
const STAR_MAX = 100000;
const KEY = /^[A-Za-z0-9_.:-]{6,80}$/;
const noTable = (e) => /no such table/i.test(String(e && e.message || e));
async function paidOf(env, userId) {
  try {
    const row = await env.DB.prepare('SELECT COALESCE(SUM(amount), 0) AS n FROM star_ledger WHERE user_id = ?1').bind(userId).first();
    return row ? row.n : 0;
  } catch (e) {
    if (noTable(e)) return 0;
    throw e;
  }
}
const starsOff = () => fail(503, 'off', '별 충전이 아직 준비되지 않았어요.');
/** 충전 별 쓰기. 남은 별을 보는 것과 적는 것을 한 문장으로 해서, 한꺼번에 여러 번 눌러도 0 아래로 내려가지 않는다.
    같은 열쇠(key)로 다시 오면 또 빼지 않고 처음 결과를 그대로 답한다 (연결이 끊겨 다시 보낸 때). */
async function spendStars(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const amount = b.amount, key = String(b.key || ''), what = String(b.what || '').slice(0, 60);
  if (!Number.isInteger(amount) || amount < 1 || amount > STAR_MAX || !KEY.test(key)) return fail(400, 'bad', '주문을 읽을 수 없어요.');
  const idem = `${user.id}:${key}`;
  try {
    const r = await env.DB.prepare('INSERT INTO star_ledger (user_id, amount, kind, source, idem, created) '
      + "SELECT ?1, -?2, 'spend', ?3, ?4, ?5 WHERE (SELECT COALESCE(SUM(amount), 0) FROM star_ledger WHERE user_id = ?1) >= ?2 ON CONFLICT(idem) DO NOTHING")
      .bind(user.id, amount, what, idem, Date.now()).run();
    const paid = await paidOf(env, user.id);
    if (r.meta.changes) return json({ ok: true, spent: amount, paid });
    const old = await env.DB.prepare("SELECT amount FROM star_ledger WHERE idem = ?1 AND user_id = ?2 AND kind = 'spend'").bind(idem, user.id).first();
    if (old) return json({ ok: true, spent: -old.amount, paid, again: true });
    return json({ error: 'short', message: '별이 모자라요.', paid }, 409);
  } catch (e) {
    if (noTable(e)) return starsOff();
    throw e;
  }
}
/** 충전·환불 적기 — 결제 서버만 부른다(ADMIN_TOKEN). 주문 번호 하나에 한 번만 적힌다.
    { login, amount, order, kind: 'credit'(기본) | 'refund' }  환불은 쓰지 않고 남은 별까지만 뺄 수 있다. */
async function adminCredit(req, env) {
  const want = env.ADMIN_TOKEN, got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!want || !got || (await sha(got)) !== (await sha(want))) return fail(404, 'none', '없는 주소예요.');
  const b = await req.json().catch(() => ({}));
  const kind = b.kind === 'refund' ? 'refund' : 'credit', amount = b.amount, order = String(b.order || '');
  if (!Number.isInteger(amount) || amount < 1 || amount > STAR_MAX || !KEY.test(order)) return fail(400, 'bad', '주문을 읽을 수 없어요.');
  const user = await env.DB.prepare('SELECT id FROM users WHERE login = ?1').bind(String(b.login || '').toLowerCase()).first();
  if (!user) return fail(400, 'user', '없는 계정이에요.');
  const idem = `${kind === 'refund' ? 'refund' : 'order'}:${order}`, t = Date.now();
  try {
    const r = kind === 'credit'
      ? await env.DB.prepare("INSERT INTO star_ledger (user_id, amount, kind, source, idem, created) VALUES (?1, ?2, 'credit', ?3, ?4, ?5) ON CONFLICT(idem) DO NOTHING")
        .bind(user.id, amount, order, idem, t).run()
      : await env.DB.prepare('INSERT INTO star_ledger (user_id, amount, kind, source, idem, created) '
        + "SELECT ?1, -?2, 'refund', ?3, ?4, ?5 WHERE (SELECT COALESCE(SUM(amount), 0) FROM star_ledger WHERE user_id = ?1) >= ?2 ON CONFLICT(idem) DO NOTHING")
        .bind(user.id, amount, order, idem, t).run();
    const paid = await paidOf(env, user.id);
    if (r.meta.changes) return json({ ok: true, done: true, paid });
    const old = await env.DB.prepare('SELECT user_id, amount FROM star_ledger WHERE idem = ?1').bind(idem).first();
    if (old) return json({ ok: true, done: false, again: true, same: old.user_id === user.id && Math.abs(old.amount) === amount, paid }); // 이미 적은 주문
    return json({ error: 'short', message: '남은 충전 별보다 많이 환불할 수 없어요.', paid }, 409);
  } catch (e) {
    if (noTable(e)) return starsOff();
    throw e;
  }
}

// ── 결제: 별 충전 · 이야기 이용권 (orders, user_pay — migrations/0003) ──
// 돈은 이 서버가 받지 않는다. 주문만 적어 두고, 결제창·승인 확인·취소는 홈페이지 결제 서버(api.todayhero.co.kr)가 한다.
//   보호자가 사기 → /api/pay/gate (덧셈 문제를 낸다) → /api/pay/start (답과 토큰 확인, 주문 적기) → 결제 서버에 결제창 값을 받아 브라우저로 돌려준다
//   결제가 끝나면 결제 서버가 /api/admin/pay/grant 를 불러 별은 우편함(mail)으로 보내고, 이용권은 바로 준다 (주문 하나에 한 번).
//   별 우편은 아이가 '받기' 해야 장부에 들어간다. 받기 전 7일 안에는 보호자가 우편함에서 청약철회(/api/mail/withdraw → 결제 서버 /api/game/pay/withdraw)를 할 수 있다.
//   환불은 관리자 화면에서: /api/admin/pay/quote 로 돌려줄 값을 묻고, 카드 취소 뒤 /api/admin/pay/refund 로 적는다.
// vars 의 PAY_ENABLED 가 "1" 이 아니면 주문을 받지 않는다 (게임의 flags.js 와 함께 켜야 한다).
// 값은 hero-adventure/game.js 의 STAR_PACKS·PASS, 결제 서버의 GameProduct 와 같아야 한다.
//   list = 화면에 보이는 값(별은 부가세 뺀 값, 이용권은 부가세 포함), won = 실제로 결제하는 값(부가세 10% 포함). 주문·환불은 전부 won 으로 센다.
const PRODUCTS = {
  stars100: { stars: 100, list: 1000, won: 1100, name: '별 100개' },
  stars200: { stars: 200, list: 1800, won: 1980, name: '별 200개' },
  stars300: { stars: 300, list: 2500, won: 2750, name: '별 300개' },
  pass1m: { days: 30, list: 9900, won: 9900, name: '이야기 이용권 1개월' },
  pass1y: { days: 365, list: 59000, won: 59000, name: '이야기 이용권 1년' }, // 쓰다가 그만두면 남은 날만큼 환불 (quoteOf)
};
const REFUND_DAYS = 7, PIN = /^\d{4}$/, PIN_TRIES = 5;
// 보호자 확인(덧셈 문제) 토큰이 살아 있는 시간. 같은 칸(slot)과 바로 앞 칸까지 받아 준다.
const GATE_TTL = 600000;
// 결제수단(키움페이 페이지 링크). 결제 서버가 계약에 없는 수단은 거절한다.
const PAY_METHODS = ['CARD', 'KAKAOPAY', 'NAVERPAY', 'SAMSUNGPAY', 'APPLEPAY', 'BANK'];
const payOn = (env) => env.PAY_ENABLED === '1';
// 웹 결제(키움페이)만 따로 멈추는 스위치. 앱의 스토어 결제는 PAY_ENABLED 와 STORE_ENABLED 로만 정해진다.
const webPayOn = (env) => payOn(env) && env.WEB_PAY !== '0';
const payOff = () => fail(503, 'off', '결제가 아직 준비되지 않았어요.');
async function payRow(env, userId) {
  try {
    return (await env.DB.prepare('SELECT pin, pin_salt, premium_until, pass_used FROM user_pay WHERE user_id = ?1').bind(userId).first()) || {};
  } catch (e) {
    if (noTable(e)) return {};
    throw e;
  }
}
/** 보호자 관리번호(숫자 4자리) 만들기·바꾸기. 이용 시간 한도를 정하고 다 쓴 날 시간을 더 줄 때 쓴다(결제 확인은 덧셈 문제 payGate).
    계정 비밀번호를 다시 적어야 한다 — 아이가 혼자 바꾸지 못하게.
    틀려도 401 로 답하지 않는다 (게임이 401 을 '로그인이 풀렸다'로 읽는다). */
async function setPin(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (!PIN.test(b.pin || '')) return fail(400, 'pin', '숫자 4자리로 적어 주세요.');
  if (user.nopw) { // 간편가입 계정은 비밀번호가 없다 — 방금(15분 안에) 간편 로그인을 한 때에만 정할 수 있다
    if (Date.now() - user.created > 900000) return fail(403, 'relogin', '로그아웃한 뒤 다시 로그인하고 15분 안에 정해 주세요.');
  } else {
    if (!HASH.test(b.hash || '')) return fail(403, 'wrong', '계정 비밀번호가 맞지 않아요.');
    const k = `pw:${user.id}:${Math.floor(Date.now() / 900000)}`;
    if ((await count(env, [k]))[0] >= 10) return fail(429, 'many', '여러 번 틀렸어요. 15분 뒤에 다시 해 주세요.');
    const row = await env.DB.prepare('SELECT salt, hash FROM users WHERE id = ?1').bind(user.id).first();
    if (!row || row.hash !== await sha(`${row.salt}:${b.hash}`)) {
      await bump(env, k, 3600000);
      return fail(403, 'wrong', '계정 비밀번호가 맞지 않아요.');
    }
  }
  const salt = rand(16);
  try {
    await env.DB.prepare('INSERT INTO user_pay (user_id, pin, pin_salt) VALUES (?1, ?2, ?3) ON CONFLICT(user_id) DO UPDATE SET pin = ?2, pin_salt = ?3')
      .bind(user.id, await sha(`${salt}:${b.pin}`), salt).run();
  } catch (e) {
    if (noTable(e)) return payOff();
    throw e;
  }
  return json({ ok: true });
}
/** 보호자 관리번호 확인. 맞으면 null, 아니면 돌려줄 대답. 15분에 다섯 번 틀리면 잠시 막는다. */
async function checkPin(env, user, pin) {
  const pay = await payRow(env, user.id);
  if (!pay.pin) return fail(403, 'nopin', '보호자 관리번호를 먼저 만들어 주세요.');
  const k = `pf:${user.id}:${Math.floor(Date.now() / 900000)}`;
  if ((await count(env, [k]))[0] >= PIN_TRIES) return fail(429, 'many', '여러 번 틀렸어요. 15분 뒤에 다시 해 주세요.');
  if (!PIN.test(pin || '') || pay.pin !== await sha(`${pay.pin_salt}:${pin}`)) {
    await bump(env, k, 3600000);
    return fail(403, 'pin', '보호자 관리번호가 맞지 않아요.');
  }
  return null;
}
// ── 보호자 이용 시간 (user_time) ──
// 보호자가 하루 한도(분)를 정해 두면 그 계정은 오늘(한국 날짜) 그만큼만 놀 수 있다. 기본은 0 = 제한 없음(24시간).
// 게임이 1분마다 쓴 초를 보내고(tick), 서버가 더한다. 한도를 다 쓰면 게임이 화면을 막고, 보호자 관리번호(user_pay.pin)를 넣어 오늘만 시간을 더 준다(extra).
// 한도 정하기·바꾸기·없애기도 관리번호가 있어야 한다 — 아이가 덧셈 문제만 풀고 보호자 화면에서 한도를 지우지 못하게.
const TICK_MAX = 120; // 한 번에 받아 주는 초 (게임은 60초마다 보낸다)
const TIME_MAX_MIN = 24 * 60;
const EXTRA_MIN = [15, 30, 60, 120, TIME_MAX_MIN]; // 더 줄 수 있는 분 (마지막은 '오늘은 제한 없이')
const timeOut = (r) => ({ limit: r.limit_min, used: r.used_sec, extra: r.extra_sec, day: r.day,
  left: r.limit_min ? Math.max(0, r.limit_min * 60 + r.extra_sec - r.used_sec) : null });
/** 오늘 기준 줄. 날짜가 바뀌었으면 쓴 시간·더 준 시간을 0 으로 본다. 표가 없으면 null. */
async function timeRow(env, userId) {
  try {
    const r = (await env.DB.prepare('SELECT limit_min, day, used_sec, extra_sec FROM user_time WHERE user_id = ?1').bind(userId).first()) || { limit_min: 0, day: '', used_sec: 0, extra_sec: 0 };
    const d = dayKey();
    if (r.day !== d) { r.day = d; r.used_sec = 0; r.extra_sec = 0; }
    return r;
  } catch (e) {
    if (noTable(e)) return null;
    throw e;
  }
}
/** /api/me 에 같이 보내는 값. 표가 없으면 제한 없음. */
async function timeInfo(env, userId) {
  const r = await timeRow(env, userId);
  return r ? timeOut(r) : { limit: 0, used: 0, extra: 0, day: dayKey(), left: null };
}
async function timeGet(env, user) {
  const info = await timeInfo(env, user.id);
  info.pin = !!(await payRow(env, user.id)).pin;
  return json(info);
}
/** 놀았던 초를 더한다. 날짜가 바뀌었으면 0 부터. 한도가 없어도 세어 두어 보호자 화면에 '오늘 놀이 시간'을 보여 준다. */
async function timeTick(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const sec = Math.min(TICK_MAX, Math.max(0, Math.floor(Number(b.sec) || 0))), d = dayKey(), now = Date.now();
  let r;
  try {
    r = await env.DB.prepare(`INSERT INTO user_time (user_id, limit_min, day, used_sec, extra_sec, updated) VALUES (?1, 0, ?2, ?3, 0, ?4)
      ON CONFLICT(user_id) DO UPDATE SET used_sec = CASE WHEN day = ?2 THEN used_sec + ?3 ELSE ?3 END, extra_sec = CASE WHEN day = ?2 THEN extra_sec ELSE 0 END, day = ?2, updated = ?4
      RETURNING limit_min, day, used_sec, extra_sec`).bind(user.id, d, sec, now).first();
  } catch (e) {
    if (noTable(e)) return json({ limit: 0, used: 0, extra: 0, day: d, left: null });
    throw e;
  }
  return json(timeOut(r));
}
/** 하루 한도 정하기(분, 0 = 제한 없음). 관리번호가 있어야 하고 맞아야 한다. 한도를 처음 정할 때도 관리번호가 먼저 있어야 한다('nopin'). */
async function timeLimit(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const min = Number(b.min);
  if (!Number.isInteger(min) || min < 0 || min > TIME_MAX_MIN) return fail(400, 'min', '0분에서 24시간 사이로 정해 주세요.');
  const bad = await checkPin(env, user, b.pin);
  if (bad) return bad;
  const d = dayKey(), now = Date.now();
  let r;
  try {
    r = await env.DB.prepare(`INSERT INTO user_time (user_id, limit_min, day, used_sec, extra_sec, updated) VALUES (?1, ?2, ?3, 0, 0, ?4)
      ON CONFLICT(user_id) DO UPDATE SET limit_min = ?2, used_sec = CASE WHEN day = ?3 THEN used_sec ELSE 0 END, extra_sec = CASE WHEN day = ?3 THEN extra_sec ELSE 0 END, day = ?3, updated = ?4
      RETURNING limit_min, day, used_sec, extra_sec`).bind(user.id, min, d, now).first();
  } catch (e) {
    if (noTable(e)) return fail(503, 'off', '이용 시간 설정이 아직 준비되지 않았어요.');
    throw e;
  }
  return json(timeOut(r));
}
/** 오늘만 시간 더 주기(분). 보호자 관리번호가 맞아야 한다. 날짜가 바뀌면 사라진다. */
async function timeExtra(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const min = Number(b.min);
  if (!EXTRA_MIN.includes(min)) return fail(400, 'min', '더 줄 시간을 골라 주세요.');
  const bad = await checkPin(env, user, b.pin);
  if (bad) return bad;
  const d = dayKey(), now = Date.now();
  let r;
  try {
    r = await env.DB.prepare(`INSERT INTO user_time (user_id, limit_min, day, used_sec, extra_sec, updated) VALUES (?1, 0, ?2, 0, ?3, ?4)
      ON CONFLICT(user_id) DO UPDATE SET extra_sec = CASE WHEN day = ?2 THEN extra_sec + ?3 ELSE ?3 END, used_sec = CASE WHEN day = ?2 THEN used_sec ELSE 0 END, day = ?2, updated = ?4
      RETURNING limit_min, day, used_sec, extra_sec`).bind(user.id, d, min * 60, now).first();
  } catch (e) {
    if (noTable(e)) return fail(503, 'off', '이용 시간 설정이 아직 준비되지 않았어요.');
    throw e;
  }
  return json(timeOut(r));
}
/** 보호자 확인 문제: 두 자리 덧셈(11~49 + 11~49). 답은 서버가 기억하지 않고, 숫자·사용자·10분 칸을 섞은 토큰으로 나중에 맞춰 본다. */
const gateSlot = (t = Date.now()) => Math.floor(t / GATE_TTL);
const gateToken = (env, user, a, b, slot) => sha(`${env.ADMIN_TOKEN}:gate:${user.id}:${a}:${b}:${slot}`);
const gateNum = () => 11 + (crypto.getRandomValues(new Uint8Array(1))[0] % 39);
async function payGate(env, user) {
  if (!payOn(env) || !env.ADMIN_TOKEN) return payOff();
  const a = gateNum(), b = gateNum();
  return json({ a, b, token: await gateToken(env, user, a, b, gateSlot()), ttl: GATE_TTL });
}
/** 덧셈 답과 토큰이 맞는지. 맞으면 null, 아니면 돌려줄 대답. 토큰은 지금 칸과 바로 앞 칸을 받아 준다. */
async function checkGate(env, user, g) {
  const a = Number(g && g.a), b = Number(g && g.b), ans = Number(g && g.answer), token = String((g && g.token) || '');
  const wrong = fail(403, 'gate', '덧셈 답이 맞지 않아요. 다시 풀어 주세요.');
  if (!Number.isInteger(a) || !Number.isInteger(b) || a < 11 || a > 49 || b < 11 || b > 49 || ans !== a + b || !token) return wrong;
  const slot = gateSlot();
  if (token !== await gateToken(env, user, a, b, slot) && token !== await gateToken(env, user, a, b, slot - 1)) return wrong;
  return null;
}
/** 결제 시작: 보호자 확인(덧셈)을 맞춰 보고, 주문을 적고, 결제 서버에서 결제창에 보낼 값을 받아 돌려준다. */
async function payStart(req, env, user) {
  if (!webPayOn(env) || !env.ADMIN_TOKEN) return payOff();
  if (idOn(env) && !user.verified_at) return fail(403, 'identity', '본인인증을 먼저 해 주세요.');
  const b = await req.json().catch(() => ({}));
  const item = String(b.item || ''), p = Object.prototype.hasOwnProperty.call(PRODUCTS, item) ? PRODUCTS[item] : null;
  if (!p) return fail(400, 'item', '살 수 없는 것이에요.');
  const bad = await checkGate(env, user, b.gate);
  if (bad) return bad;
  if (await bump(env, `po:${user.id}:${dayKey()}`, 2 * DAY) > 20) return fail(429, 'many', '오늘은 더 주문할 수 없어요. 내일 다시 해 주세요.');
  const order = `${p.stars ? 'GS' : 'GP'}${user.id}-${Date.now().toString(36)}${rand(2)}`;
  try {
    await env.DB.prepare("INSERT INTO orders (id, user_id, product, stars, days, won, status, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'pending', ?7)")
      .bind(order, user.id, item, p.stars || 0, p.days || 0, p.won, Date.now()).run();
  } catch (e) {
    if (noTable(e)) return payOff();
    throw e;
  }
  let r;
  try {
    r = await fetch(`${(env.PAY_BACKEND || 'https://api.todayhero.co.kr').replace(/\/+$/, '')}/api/game/pay/prepare`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ADMIN_TOKEN}` },
      body: JSON.stringify({ orderNo: order, login: user.login, product: item, amount: p.won, name: p.name, type: b.type === 'P' ? 'P' : 'M',
        method: PAY_METHODS.includes(b.method) ? b.method : 'CARD' }),
    });
  } catch (e) {
    return fail(502, 'pay', '결제하는 곳과 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.');
  }
  const data = await r.json().catch(() => null);
  if (!r.ok || !data || !data.action || !data.fields) {
    console.log('pay prepare', r.status, JSON.stringify(data).slice(0, 200));
    // 결제 서버가 "이 수단은 지금 쓸 수 없다"처럼 이유를 말해 주면 그대로 보여 준다
    if (r.status === 400 && data && data.message) return fail(400, 'method', String(data.message));
    return fail(502, 'pay', '결제를 시작하지 못했어요. 잠시 뒤에 다시 해 주세요.');
  }
  return json({ order, action: data.action, fields: data.fields, method: data.method || 'CARD', popup: data.popup || null });
}
/** 보호자가 보는 결제·사용 내역 */
async function payHistory(env, user) {
  try {
    const o = await env.DB.prepare("SELECT id, product, stars, days, won, status, created, paid_at, refund_won, channel FROM orders WHERE user_id = ?1 AND status != 'pending' ORDER BY created DESC LIMIT 50").bind(user.id).all();
    const l = await env.DB.prepare('SELECT amount, kind, source, created FROM star_ledger WHERE user_id = ?1 ORDER BY id DESC LIMIT 100').bind(user.id).all();
    const pay = await payRow(env, user.id);
    return json({ orders: o.results, ledger: l.results, paid: await paidOf(env, user.id), pass: pay.premium_until || 0 });
  } catch (e) {
    if (noTable(e)) return json({ orders: [], ledger: [], paid: 0, pass: 0 });
    throw e;
  }
}
/** 이용권으로만 열리는 이야기에 들어갔다는 표시 (환불 기준: 이용권을 쓴 뒤에는 환불하지 않는다) */
async function passUse(env, user) {
  try {
    await env.DB.prepare('UPDATE user_pay SET pass_used = ?2 WHERE user_id = ?1 AND premium_until > ?2').bind(user.id, Date.now()).run();
  } catch (e) {
    if (!noTable(e)) throw e;
  }
  return json({ ok: true });
}
const isAdmin = async (req, env) => {
  const want = env.ADMIN_TOKEN, got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  return !!want && !!got && (await sha(got)) === (await sha(want));
};
const orderOf = (env, id) => env.DB.prepare('SELECT o.*, u.login FROM orders o JOIN users u ON u.id = o.user_id WHERE o.id = ?1').bind(id).first();
/** 결제가 끝난 주문에 별·이용권을 준다 — 결제 서버만 부른다. 주는 일과 '줬다'는 표시를 한 묶음으로 해서 두 번 주지 않는다. */
async function adminGrant(req, env) {
  if (!await isAdmin(req, env)) return fail(404, 'none', '없는 주소예요.');
  const b = await req.json().catch(() => ({}));
  const id = String(b.order || '');
  if (!KEY.test(id)) return fail(400, 'bad', '주문을 읽을 수 없어요.');
  try {
    const o = await orderOf(env, id);
    if (!o) return fail(400, 'order', '없는 주문이에요.');
    if (b.amount !== o.won) return fail(409, 'amount', '주문한 값과 결제한 값이 달라요.');
    const g = await grantOrder(env, o);
    return json({ ok: true, done: g.done, again: !g.done, status: g.status, paid: g.paid, pass: g.pass });
  } catch (e) {
    if (noTable(e)) return payOff();
    throw e;
  }
}
/** 주문 하나에 별·이용권을 준다(키움페이·앱 결제 공통). 주는 일과 '줬다'는 표시를 한 묶음으로 해서 두 번 주지 않는다. */
async function grantOrder(env, o) {
  const id = o.id;
  {
    const t = Date.now(), pending = "EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'pending')";
    // 별은 우편으로 보낸다. 아이가 우편을 '받기' 하면 그때 장부에 들어가고(mailClaim), 받기 전에는 보호자가 청약철회를 할 수 있다.
    const give = o.stars
      ? [env.DB.prepare(`INSERT INTO mail (to_user, kind, order_id, stars, created) SELECT ?2, 'pay', ?1, ?3, ?4 WHERE ${pending} ON CONFLICT(order_id) DO NOTHING`)
        .bind(id, o.user_id, o.stars, t)]
      : [env.DB.prepare('INSERT INTO user_pay (user_id) VALUES (?1) ON CONFLICT(user_id) DO NOTHING').bind(o.user_id),
        env.DB.prepare(`UPDATE user_pay SET premium_until = MAX(premium_until, ?3) + ?4 WHERE user_id = ?2 AND ${pending}`).bind(id, o.user_id, t, o.days * DAY)];
    const out = await env.DB.batch(give.concat(env.DB.prepare("UPDATE orders SET status = 'paid', paid_at = ?2 WHERE id = ?1 AND status = 'pending'").bind(id, t)));
    const done = !!out[out.length - 1].meta.changes;
    const pay = await payRow(env, o.user_id);
    return { done, status: done ? 'paid' : o.status, paid: await paidOf(env, o.user_id), pass: pay.premium_until || 0 };
  }
}
/** 이 주문으로 산 이용권이 아직 남은 시간(ms). 나중에 더 산 이용권은 뒤에 이어 붙으므로 빼고 본다. */
async function passLeft(env, o, pay) {
  const later = await env.DB.prepare("SELECT COALESCE(SUM(days), 0) AS d FROM orders WHERE user_id = ?1 AND days > 0 AND status = 'paid' AND id != ?2 AND paid_at > ?3").bind(o.user_id, o.id, o.paid_at).first();
  return Math.max(0, Math.min(o.days * DAY, (pay.premium_until || 0) - Date.now() - later.d * DAY));
}
/** 지금 환불하면 돌려줄 값. 별: 쓰지 않고 남은 충전 별만큼(그 주문의 별 개수까지). 이용권: 7일 안이고 아직 쓰지 않았을 때만 전액. */
async function quoteOf(env, o) {
  const base = { order: o.id, login: o.login, product: o.product, paidWon: o.won, status: o.status, stars: 0, won: 0, days: 0 };
  if (o.status !== 'paid') return Object.assign(base, { reason: o.status === 'refunded' ? '이미 환불한 주문이에요.' : '결제가 끝나지 않은 주문이에요.' });
  const within = Date.now() - o.paid_at <= REFUND_DAYS * DAY;
  if (o.stars && !o.claimed_at) { // 우편을 아직 받지 않았다 = 장부에 들어간 별이 없다
    return Object.assign(base, { stars: o.stars, won: o.won, unclaimed: true, reason: within ? '우편을 아직 받지 않아서 모두 돌려줘요 (청약철회).' : '우편을 아직 받지 않았어요. 청약철회 기간(7일)은 지났지만 받은 별이 없어 모두 돌려줄 수 있어요.' });
  }
  if (o.stars) {
    const left = Math.max(0, Math.min(o.stars, await paidOf(env, o.user_id)));
    const won = Math.min(o.won, Math.floor(left * o.won / o.stars));
    return Object.assign(base, { stars: left, won, reason: '우편을 받은 주문이라 청약철회 대상은 아니에요(관리자 판단으로만 환불). ' + (left === o.stars ? (within ? '쓰지 않아서 모두 환불해요.' : '남은 충전 별이 그대로라 모두 환불해요.') : left ? `쓰고 남은 충전 별 ${left}개만큼 환불해요.` : '남은 충전 별이 없어서 환불할 것이 없어요.') });
  }
  const pay = await payRow(env, o.user_id), used = (pay.pass_used || 0) >= o.paid_at;
  if (within && !used) return Object.assign(base, { won: o.won, days: o.days, reason: '7일 안이고 이용권으로 연 이야기가 없어서 모두 환불해요.' });
  if (o.days > 31) { // 1년 이용권: 쓰다가 그만두면 위약금 없이 남은 날만큼 돌려준다 (하루가 안 되게 남은 날은 하루로 센다)
    const left = Math.ceil(await passLeft(env, o, pay) / DAY);
    return Object.assign(base, { won: Math.floor(o.won * left / o.days), days: left, reason: left ? `1년 이용권이라 남은 ${left}일만큼 환불해요 (위약금 없음).` : '이용 기간이 끝나서 환불할 것이 없어요.' });
  }
  return Object.assign(base, { reason: used ? '이용권으로 이야기를 열어 봐서 환불할 수 없어요.' : '결제한 지 7일이 지나서 환불할 수 없어요.' });
}
async function adminQuote(req, env) {
  if (!await isAdmin(req, env)) return fail(404, 'none', '없는 주소예요.');
  const b = await req.json().catch(() => ({}));
  try {
    const o = KEY.test(String(b.order || '')) ? await orderOf(env, String(b.order)) : null;
    if (!o) return fail(400, 'order', '없는 주문이에요.');
    return json(await quoteOf(env, o));
  } catch (e) {
    if (noTable(e)) return payOff();
    throw e;
  }
}
/** 환불 적기 — 카드 취소가 끝난 뒤 결제 서버가 부른다. { order, won, stars }: 물어본 값 그대로.
    그 사이에 별을 더 썼더라도 남은 별까지만 빼서 0 아래로 내려가지 않는다. 주문 하나에 한 번만 적힌다. */
async function adminRefund(req, env) {
  if (!await isAdmin(req, env)) return fail(404, 'none', '없는 주소예요.');
  const b = await req.json().catch(() => ({}));
  const id = String(b.order || '');
  if (!KEY.test(id) || !Number.isInteger(b.won) || b.won < 1) return fail(400, 'bad', '주문을 읽을 수 없어요.');
  try {
    const o = await orderOf(env, id);
    if (!o) return fail(400, 'order', '없는 주문이에요.');
    if (o.status === 'refunded') return json({ ok: true, done: false, again: true, won: o.refund_won, stars: o.refund_stars });
    if (o.status !== 'paid') return fail(409, 'state', '결제가 끝나지 않은 주문이에요.');
    if (b.won > o.won) return fail(409, 'amount', '결제한 값보다 많이 환불할 수 없어요.');
    const r = await refundOrder(env, o, b.won, Number.isInteger(b.stars) ? b.stars : 0);
    return json({ ok: true, done: r.done, again: !r.done, won: b.won, stars: r.stars, paid: await paidOf(env, o.user_id) });
  } catch (e) {
    if (noTable(e)) return payOff();
    throw e;
  }
}
/** 환불을 장부에 적는다. 별 주문은 우편을 받았는지에 따라 다르다:
    받기 전 — 장부에 들어간 별이 없으니 빼지 않고 우편만 거둔다(청약철회). 받은 뒤 — 남은 충전 별까지만 뺀다.
    키움페이 취소·스토어 환불 공통. 받았는지는 같은 묶음 안에서 다시 보므로, 그 사이에 받기를 눌러도 두 가지가 섞이지 않는다. */
async function refundOrder(env, o, won, wantStars) {
  const id = o.id, t = Date.now(), paidNow = "EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'paid')";
  const stars = o.stars ? (o.claimed_at ? Math.max(0, Math.min(o.stars, Number.isInteger(wantStars) ? wantStars : 0)) : o.stars) : 0;
  const take = o.stars
    ? [env.DB.prepare(`INSERT INTO star_ledger (user_id, amount, kind, source, idem, created) SELECT ?2, -MIN(?3, MAX(0, (SELECT COALESCE(SUM(amount), 0) FROM star_ledger WHERE user_id = ?2))), 'refund', ?1, ?4, ?5 WHERE ${paidNow} AND (SELECT claimed_at FROM orders WHERE id = ?1) IS NOT NULL ON CONFLICT(idem) DO NOTHING`)
      .bind(id, o.user_id, stars, `refund:${id}`, t),
      env.DB.prepare(`UPDATE mail SET gone_at = ?2 WHERE order_id = ?1 AND claimed_at IS NULL AND ${paidNow}`).bind(id, t)]
    : [env.DB.prepare(`UPDATE user_pay SET premium_until = MAX(?3, premium_until - ?4) WHERE user_id = ?2 AND ${paidNow}`).bind(id, o.user_id, t, await passLeft(env, o, await payRow(env, o.user_id)))];
  const out = await env.DB.batch(take.concat(env.DB.prepare("UPDATE orders SET status = 'refunded', refund_won = ?2, refund_stars = ?3, refunded_at = ?4 WHERE id = ?1 AND status = 'paid'").bind(id, won, stars, t)));
  return { done: !!out[out.length - 1].meta.changes, won, stars };
}

// ── 앱 결제: 구글 플레이 · 애플 (orders.channel · store_token — migrations/0007) ──
// 앱(hero-app) 안에서는 키움페이 대신 스토어 결제를 쓴다. 웹은 그대로 키움페이(위 payStart).
//   보호자 확인(덧셈) → /api/pay/store/start (주문을 적고 스토어 상품 ID 와 계정 표시값을 준다) → 앱이 스토어 결제창을 연다
//   → /api/pay/store/verify (이 서버가 구글·애플 서버에 결제를 직접 물어 확인하고 별·이용권을 준다. 구글은 여기서 '소비' 처리)
//   → 앱이 거래를 마친다(애플 finish). 앱이 중간에 꺼져도 다음에 가게를 열 때 끝나지 않은 거래를 verify 로 다시 보낸다.
// 스토어 상품 ID 는 PRODUCTS 의 이름 그대로다(stars100 · stars200 · stars300 · pass1m, 모두 '소비성' 일회 상품).
// 켜기: vars STORE_ENABLED = "1" 과 비밀 값(npx wrangler secret put ...)
//   구글: GOOGLE_PLAY_SA = 서비스 계정 JSON 통째로(또는 base64 로 감싼 것) (Play Console 에서 그 계정에 '재무 데이터 보기'·'주문 및 구독 관리' 권한)
//   애플: APPLE_IAP_KEY = .p8 파일 내용, APPLE_IAP_KEY_ID, APPLE_IAP_ISSUER (App Store Connect → 사용자 및 액세스 → 통합 → 앱 내 구입)
// 구글에서 환불·취소된 결제는 매일 예약 작업(storeVoided)이 찾아 별·이용권을 거둔다. 애플 환불 알림은 아직 받지 않는다.
const APP_ID = 'kr.co.todayhero.game';
const STORES = ['google', 'apple'];
const STORE_TOKEN = /^[A-Za-z0-9._:-]{6,1000}$/;
const noColumn = (e) => /no such column|has no column/i.test(String(e && e.message || e));
const storeOn = (env, s) => env.STORE_ENABLED === '1' && !!env.ADMIN_TOKEN
  && (s === 'google' ? !!env.GOOGLE_PLAY_SA : s === 'apple' ? !!(env.APPLE_IAP_KEY && env.APPLE_IAP_KEY_ID && env.APPLE_IAP_ISSUER) : false);
const pkgOf = (env) => env.ANDROID_PACKAGE || APP_ID;
const bundleOf = (env) => env.APPLE_BUNDLE_ID || APP_ID;
const productOf = (item) => (Object.prototype.hasOwnProperty.call(PRODUCTS, item) ? PRODUCTS[item] : null);
const newOrderId = (p, user) => `${p.stars ? 'GS' : 'GP'}${user.id}-${Date.now().toString(36)}${rand(2)}`;
/** 계정마다 늘 같은 UUID 모양 값. 스토어 결제에 붙여 보내고(구글 obfuscatedAccountId · 애플 appAccountToken), 확인할 때 이 계정의 결제인지 본다. */
async function storeAccount(env, user) {
  const h = await sha(`${env.ADMIN_TOKEN}:store:${user.id}`);
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-${'89ab'[parseInt(h[16], 16) & 3]}${h.slice(17, 20)}-${h.slice(20, 32)}`;
}
const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const pemDer = (pem) => unb64u(String(pem).replace(/\\n/g, '\n').replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
/** JWT 서명. RS256 = 구글 서비스 계정(RSA), ES256 = 애플 앱 내 구입 키(P-256). */
async function signJwt(header, payload, keyPem) {
  const rsa = header.alg === 'RS256';
  const key = await crypto.subtle.importKey('pkcs8', pemDer(keyPem), rsa ? { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } : { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const enc = (o) => b64u(new TextEncoder().encode(JSON.stringify(o)));
  const data = `${enc(header)}.${enc(payload)}`;
  const sig = await crypto.subtle.sign(rsa ? { name: 'RSASSA-PKCS1-v1_5' } : { name: 'ECDSA', hash: 'SHA-256' }, key, new TextEncoder().encode(data));
  return `${data}.${b64u(sig)}`;
}
let googleTok = null; // { token, exp } — 한 시간짜리 접근 토큰을 다시 쓴다
async function googleToken(env) {
  if (googleTok && googleTok.exp > Date.now() + 60000) return googleTok.token;
  const raw = String(env.GOOGLE_PLAY_SA).trim(); // JSON 그대로 또는 base64 로 감싼 JSON
  const sa = JSON.parse(raw.startsWith('{') ? raw : atob(raw)), now = Math.floor(Date.now() / 1000), aud = sa.token_uri || 'https://oauth2.googleapis.com/token';
  const jwt = await signJwt({ alg: 'RS256', typ: 'JWT' }, { iss: sa.client_email, scope: 'https://www.googleapis.com/auth/androidpublisher', aud, iat: now, exp: now + 3600 }, sa.private_key);
  const r = await fetch(aud, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: `grant_type=${encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer')}&assertion=${jwt}` });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw new Error(`google token ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
  googleTok = { token: d.access_token, exp: Date.now() + (d.expires_in || 3600) * 1000 };
  return googleTok.token;
}
// PLAY_API · APPLE_API 는 로컬 시험(가짜 스토어 서버)에서만 쓴다. 운영에는 두지 않는다.
const playApi = (env) => `${env.PLAY_API || 'https://androidpublisher.googleapis.com'}/androidpublisher/v3/applications/${encodeURIComponent(pkgOf(env))}`;
/** 구글 결제 확인 → { state: 'paid' | 'pending' | 'bad', product, account, storeOrder, test } */
async function googleCheck(env, item, token) {
  const r = await fetch(`${playApi(env)}/purchases/products/${encodeURIComponent(item)}/tokens/${encodeURIComponent(token)}`, { headers: { authorization: `Bearer ${await googleToken(env)}` } });
  if (r.status === 400 || r.status === 404 || r.status === 410) return { state: 'bad' };
  const d = await r.json().catch(() => null);
  if (!r.ok || !d) throw new Error(`google get ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
  return { state: d.purchaseState === 0 ? 'paid' : d.purchaseState === 2 ? 'pending' : 'bad', product: item,
    account: d.obfuscatedExternalAccountId || '', storeOrder: String(d.orderId || ''), test: d.purchaseType === 0 };
}
/** 구글 '소비' — 해야 같은 상품을 다시 살 수 있고, 3일 안에 안 하면 구글이 결제를 돌려준다. */
async function googleConsume(env, item, token) {
  const r = await fetch(`${playApi(env)}/purchases/products/${encodeURIComponent(item)}/tokens/${encodeURIComponent(token)}:consume`,
    { method: 'POST', headers: { authorization: `Bearer ${await googleToken(env)}` } });
  if (!r.ok) console.log('google consume', r.status, (await r.text().catch(() => '')).slice(0, 200));
  return r.ok;
}
/** 애플 결제 확인(App Store Server API, 거래 번호로 묻는다). 운영에 없으면 샌드박스(심사·테스트 결제)에 묻는다 — 애플 권장 순서. */
async function appleCheck(env, transactionId) {
  const now = Math.floor(Date.now() / 1000);
  const jwt = await signJwt({ alg: 'ES256', kid: env.APPLE_IAP_KEY_ID, typ: 'JWT' },
    { iss: env.APPLE_IAP_ISSUER, iat: now, exp: now + 1800, aud: 'appstoreconnect-v1', bid: bundleOf(env) }, env.APPLE_IAP_KEY);
  for (const host of env.APPLE_API ? [env.APPLE_API] : ['https://api.storekit.itunes.apple.com', 'https://api.storekit-sandbox.itunes.apple.com']) {
    const r = await fetch(`${host}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, { headers: { authorization: `Bearer ${jwt}` } });
    if (r.status === 404) continue;
    const d = await r.json().catch(() => null);
    if (r.status === 400) return { state: 'bad' };
    if (!r.ok || !d || !d.signedTransactionInfo) throw new Error(`apple get ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
    // 애플 서버가 TLS 로 직접 준 값이라 그대로 읽는다
    const t = JSON.parse(new TextDecoder().decode(unb64u(String(d.signedTransactionInfo).split('.')[1])));
    if (t.bundleId !== bundleOf(env)) return { state: 'bad' };
    return { state: t.revocationDate ? 'bad' : 'paid', product: t.productId, account: String(t.appAccountToken || '').toLowerCase(),
      storeOrder: String(t.transactionId || ''), test: t.environment === 'Sandbox' };
  }
  return { state: 'bad' };
}
async function payNow(env, userId) {
  const pay = await payRow(env, userId);
  return { paid: await paidOf(env, userId), pass: pay.premium_until || 0 };
}
/** 앱이 스토어 결제를 쓸 수 있는지(가게 화면이 묻는다) */
function storeConfig(env) {
  return json({ on: payOn(env), google: payOn(env) && storeOn(env, 'google'), apple: payOn(env) && storeOn(env, 'apple'), items: Object.keys(PRODUCTS) });
}
/** 앱 결제 시작: 보호자 확인(덧셈)을 맞춰 보고 주문을 적는다. 결제창은 앱이 스토어로 연다. */
async function storeStart(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const store = STORES.includes(b.store) ? b.store : '';
  if (!payOn(env) || !storeOn(env, store)) return payOff();
  if (idOn(env) && !user.verified_at) return fail(403, 'identity', '본인인증을 먼저 해 주세요.');
  const item = String(b.item || ''), p = productOf(item);
  if (!p) return fail(400, 'item', '살 수 없는 것이에요.');
  const bad = await checkGate(env, user, b.gate);
  if (bad) return bad;
  if (await bump(env, `po:${user.id}:${dayKey()}`, 2 * DAY) > 20) return fail(429, 'many', '오늘은 더 주문할 수 없어요. 내일 다시 해 주세요.');
  const order = newOrderId(p, user);
  try {
    await env.DB.prepare("INSERT INTO orders (id, user_id, product, stars, days, won, status, created, channel) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'pending', ?7, ?8)")
      .bind(order, user.id, item, p.stars || 0, p.days || 0, p.won, Date.now(), store).run();
  } catch (e) {
    if (noTable(e) || noColumn(e)) return payOff();
    throw e;
  }
  return json({ order, product: item, account: await storeAccount(env, user) });
}
/** 앱 결제 확인 → 지급. { store, product, token(구글 purchaseToken · 애플 transactionId), order? }
    같은 결제는 store_token(고유)으로 한 번만 지급한다. 주문이 없으면(앱이 꺼진 뒤 복구) 지금 적는다. */
async function storeVerify(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const store = STORES.includes(b.store) ? b.store : '';
  if (!payOn(env) || !storeOn(env, store)) return payOff();
  const item = String(b.product || ''), p = productOf(item), token = String(b.token || '');
  if (!p || !STORE_TOKEN.test(token)) return fail(400, 'bad', '결제를 읽을 수 없어요.');
  if (await bump(env, `sv:${user.id}:${dayKey()}`, 2 * DAY) > 60) return fail(429, 'many', '오늘은 더 확인할 수 없어요. 내일 다시 해 주세요.');
  let c;
  try {
    c = store === 'google' ? await googleCheck(env, item, token) : await appleCheck(env, token);
  } catch (e) {
    console.log('store check', store, String(e && e.message || e));
    return fail(502, 'store', '결제를 확인하지 못했어요. 잠시 뒤에 가게를 다시 열면 이어서 확인해요. 결제한 것은 사라지지 않아요.');
  }
  if (c.state === 'pending') return json({ ok: true, state: 'pending' });
  if (c.state !== 'paid' || c.product !== item) return fail(400, 'store', '확인되지 않은 결제예요.');
  if (c.account && c.account !== await storeAccount(env, user)) return fail(403, 'account', '다른 계정으로 한 결제예요. 결제할 때 쓴 계정으로 로그인해 주세요.');
  const key = `${store}:${token}`;
  try {
    const seen = await env.DB.prepare('SELECT id, user_id, status FROM orders WHERE store_token = ?1').bind(key).first();
    if (seen) {
      if (seen.user_id !== user.id) return fail(409, 'account', '다른 계정에 이미 들어간 결제예요.');
      const consumed = store === 'google' ? await googleConsume(env, item, token).catch(() => false) : true;
      return json(Object.assign({ ok: true, state: seen.status, done: false, again: true, order: seen.id, consumed }, await payNow(env, user.id)));
    }
    let id = KEY.test(String(b.order || '')) ? String(b.order) : '';
    const mine = id ? await env.DB.prepare("SELECT id FROM orders WHERE id = ?1 AND user_id = ?2 AND product = ?3 AND channel = ?4 AND status = 'pending' AND store_token IS NULL")
      .bind(id, user.id, item, store).first() : null;
    if (!mine) {
      id = newOrderId(p, user);
      await env.DB.prepare("INSERT INTO orders (id, user_id, product, stars, days, won, status, created, channel) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'pending', ?7, ?8)")
        .bind(id, user.id, item, p.stars || 0, p.days || 0, p.won, Date.now(), store).run();
    }
    await env.DB.prepare('UPDATE orders SET store_token = ?2, store_order = ?3 WHERE id = ?1 AND store_token IS NULL').bind(id, key, c.storeOrder.slice(0, 80)).run();
    const g = await grantOrder(env, await orderOf(env, id));
    const consumed = store === 'google' ? await googleConsume(env, item, token).catch(() => false) : true;
    return json({ ok: true, state: 'paid', done: g.done, again: !g.done, order: id, consumed, test: !!c.test, paid: g.paid, pass: g.pass });
  } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message || e))) return fail(409, 'again', '이미 확인하고 있는 결제예요. 잠시 뒤에 가게를 다시 열어 주세요.');
    if (noTable(e) || noColumn(e)) return payOff();
    throw e;
  }
}
/** 매일: 구글에서 환불·취소(지불 거절 포함)된 결제를 찾아 별·이용권을 거둔다. 최근 30일을 매번 다시 봐서 하루 이틀 빠져도 괜찮다. */
async function storeVoided(env) {
  if (!storeOn(env, 'google')) return;
  let next = '', n = 0;
  do {
    const r = await fetch(`${playApi(env)}/purchases/voidedpurchases?startTime=${Date.now() - 30 * DAY}&maxResults=1000${next ? `&token=${encodeURIComponent(next)}` : ''}`,
      { headers: { authorization: `Bearer ${await googleToken(env)}` } });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(`google voided ${r.status} ${JSON.stringify(d).slice(0, 200)}`);
    for (const v of d.voidedPurchases || []) {
      const o = await env.DB.prepare('SELECT * FROM orders WHERE store_token = ?1').bind(`google:${v.purchaseToken}`).first();
      if (!o || o.status !== 'paid') continue;
      if ((await refundOrder(env, o, o.won, o.stars)).done) n++;
    }
    next = (d.tokenPagination && d.tokenPagination.nextPageToken) || '';
  } while (next);
  if (n) console.log('store voided', n);
}

/** 애플 App Store Server Notifications V2 — App Store Connect 의 '프로덕션·샌드박스 서버 URL' 에
    https://game.todayhero.co.kr/api/pay/store/apple-notify 를 적는다.
    알림(signedPayload)은 서명을 직접 검증하지 않고 거래 번호만 꺼낸 뒤, 그 번호로 애플 서버(appleCheck)에 다시 물어서
    정말 환불·취소(revocationDate)된 결제일 때만 그 주문의 별·이용권을 거둔다(받지 않은 별 우편은 사라짐). 가짜 알림으로는 아무것도 바뀌지 않는다.
    애플은 200 이 아니면 다시 보내므로, 우리가 다룰 일이 아니거나 이미 처리한 알림도 200 으로 답한다. */
const APPLE_TAKE = ['REFUND', 'REVOKE'];
async function appleNotify(req, env) {
  const ok = () => json({ ok: true });
  if (!storeOn(env, 'apple')) return ok();
  const b = await req.json().catch(() => ({}));
  const part = (jws) => { try { return JSON.parse(new TextDecoder().decode(unb64u(String(jws || '').split('.')[1] || ''))); } catch (e) { return null; } };
  const n = part(b.signedPayload);
  if (!n || !APPLE_TAKE.includes(n.notificationType)) return ok();
  const tx = part(n.data && n.data.signedTransactionInfo);
  const id = tx && String(tx.transactionId || '');
  if (!id || !/^\d{1,40}$/.test(id) || (tx.bundleId && tx.bundleId !== bundleOf(env))) return ok();
  const o = await env.DB.prepare('SELECT * FROM orders WHERE store_token = ?1').bind(`apple:${id}`).first();
  if (!o || o.status !== 'paid') return ok();
  let c;
  try { c = await appleCheck(env, id); } catch (e) { console.log('apple notify check', String(e && e.message || e)); return fail(502, 'store', 'retry'); } // 애플이 나중에 다시 보낸다
  if (c.state !== 'bad') return ok(); // 애플이 아직 취소로 보지 않는다
  const r = await refundOrder(env, o, o.won, o.stars);
  console.log('apple refund', o.id, n.notificationType, r.done);
  return ok();
}

// ── 우편함 (migrations/0008_mail.sql) ──
// 결제한 별이 오는 곳이자, 서로 친구로 추가한 아이끼리 짧은 우편을 주고받는 곳. 실시간 대화가 아니라 우편이다.
// 지키는 것: 서로 추가한 친구만 · 글은 60자, 전화번호·주소·링크·욕은 막음 · 하루 30통 · 보호자가 끌 수 있음(users.mail_off) · 90일 지난 우편은 지움.
const NICK = /^[가-힣a-zA-Z0-9]{2,8}$/;
const POST_DAY = 30, MAIL_KEEP = 90 * DAY, MAIL_LEN = 60;
const BAD = ['시발', '씨발', '씨바', 'ㅅㅂ', 'ㅆㅂ', '병신', 'ㅂㅅ', '개새', '새끼', '존나', 'ㅈㄴ', '좆', '미친', 'ㅁㅊ', '닥쳐', '꺼져', '죽어', '죽을래', '섹스', 'fuck', 'shit', 'sex', 'bitch'];
const badText = (s) => { const k = String(s).toLowerCase().replace(/[\s._\-~!?·,]/g, ''); return BAD.some((w) => k.includes(w)); };
/** 아이 글 거르기: 이유가 있으면 그 말을, 괜찮으면 '' */
function mailBlock(s) {
  const t = String(s || '');
  if (/\d[\d\s\-.)(]{2,}\d/.test(t) || /[일이삼사오육칠팔구공영]{4,}/.test(t)) return '숫자(전화번호 같은 것)는 우편에 쓸 수 없어요.';
  if (/https?:|www\.|\.(com|net|kr|io|me)\b|@|카톡|kakao|instagram|인스타|유튜브|youtube|주소|동\s*\d+\s*호/i.test(t)) return '주소·연락처·링크는 우편에 쓸 수 없어요.';
  if (badText(t)) return '고운 말로 다시 써 볼까요?';
  return '';
}
const STICKERS = ['😀', '😍', '🥰', '😂', '😮', '😢', '👍', '👏', '🎉', '🎂', '🌈', '⭐', '❤️', '🌸', '🐶', '🐱', '🦖', '🚗', '⚽', '🍦'];
const nickOf = (env, userId) => env.DB.prepare('SELECT nick FROM users WHERE id = ?1').bind(userId).first().then((r) => (r && r.nick) || '');
async function mailUnread(env, userId) {
  try {
    const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM mail WHERE to_user = ?1 AND gone_at IS NULL AND (read_at IS NULL OR (kind = 'pay' AND claimed_at IS NULL))").bind(userId).first();
    const a = await env.DB.prepare("SELECT COUNT(*) AS n FROM friends f WHERE f.friend_id = ?1 AND f.state = 1 AND NOT EXISTS (SELECT 1 FROM friends g WHERE g.user_id = ?1 AND g.friend_id = f.user_id)").bind(userId).first();
    return (r ? r.n : 0) + (a ? a.n : 0);
  } catch (e) {
    if (noTable(e) || /no such column/i.test(String(e && e.message || e))) return 0;
    throw e;
  }
}
const mailOff = () => fail(503, 'off', '우편함이 아직 준비되지 않았어요.');
/** 보호자가 친구 우편을 껐는지 (표가 아직 없으면 false — 로그인은 그대로 되게 따로 읽는다) */
async function mailOffOf(env, userId) {
  try { const r = await env.DB.prepare('SELECT mail_off FROM users WHERE id = ?1').bind(userId).first(); return !!(r && r.mail_off); } catch (e) { return false; }
}
/** 우편함 전체: 내 우편 이름, 받은 우편, 친구, 친구 신청 */
async function mailList(env, user) {
  try {
    const now = Date.now();
    await env.DB.prepare("DELETE FROM mail WHERE to_user = ?1 AND kind = 'msg' AND created < ?2").bind(user.id, now - MAIL_KEEP).run();
    const me = await env.DB.prepare('SELECT nick, mail_off FROM users WHERE id = ?1').bind(user.id).first();
    const items = await env.DB.prepare(`SELECT m.id, m.kind, m.stars, m.body, m.sticker, m.created, m.read_at, m.claimed_at, m.lock_at, u.nick AS from_nick,
        o.status AS o_status, o.paid_at AS o_paid, o.won AS o_won, o.channel AS o_channel
      FROM mail m LEFT JOIN users u ON u.id = m.from_user LEFT JOIN orders o ON o.id = m.order_id
      WHERE m.to_user = ?1 AND m.gone_at IS NULL ORDER BY (m.kind = 'pay' AND m.claimed_at IS NULL) DESC, m.created DESC LIMIT 60`).bind(user.id).all();
    const fr = await env.DB.prepare(`SELECT u.nick, f.created, EXISTS (SELECT 1 FROM friends g WHERE g.user_id = f.friend_id AND g.friend_id = ?1 AND g.state = 1) AS mutual, u.mail_off AS off
      FROM friends f JOIN users u ON u.id = f.friend_id WHERE f.user_id = ?1 AND f.state = 1 ORDER BY f.created`).bind(user.id).all();
    const asks = await env.DB.prepare(`SELECT u.nick FROM friends f JOIN users u ON u.id = f.user_id
      WHERE f.friend_id = ?1 AND f.state = 1 AND u.nick IS NOT NULL AND NOT EXISTS (SELECT 1 FROM friends g WHERE g.user_id = ?1 AND g.friend_id = f.user_id) ORDER BY f.created DESC LIMIT 20`).bind(user.id).all();
    return json({
      nick: (me && me.nick) || '', off: !!(me && me.mail_off), stickers: STICKERS, keepDays: REFUND_DAYS,
      items: items.results.map((m) => ({
        id: m.id, kind: m.kind, from: m.from_nick || '', stars: m.stars, body: m.body || '', sticker: m.sticker || '', created: m.created,
        read: !!m.read_at, claimed: !!m.claimed_at, busy: !!m.lock_at, won: m.o_won || 0,
        withdraw: m.kind === 'pay' && !m.claimed_at && !m.lock_at && m.o_status === 'paid' && now - m.o_paid <= REFUND_DAYS * DAY && (m.o_channel || 'web') === 'web', store: m.kind === 'pay' && (m.o_channel || 'web') !== 'web' ? m.o_channel : '', // 앱 결제는 스토어에서 환불
        until: m.kind === 'pay' && m.o_paid ? m.o_paid + REFUND_DAYS * DAY : 0,
      })),
      friends: fr.results.map((f) => ({ nick: f.nick, mutual: !!f.mutual, off: !!f.off })),
      asks: asks.results.map((a) => a.nick),
    });
  } catch (e) {
    if (noTable(e) || /no such column/i.test(String(e && e.message || e))) return mailOff();
    throw e;
  }
}
const mailId = (b) => (Number.isInteger(b.id) && b.id > 0 ? b.id : 0);
async function mailRead(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (!mailId(b)) return fail(400, 'bad', '우편을 찾지 못했어요.');
  await env.DB.prepare('UPDATE mail SET read_at = ?3 WHERE id = ?1 AND to_user = ?2 AND read_at IS NULL').bind(b.id, user.id, Date.now()).run();
  return json({ ok: true, unread: await mailUnread(env, user.id) });
}
/** 결제한 별 우편 받기 — 받는 순간 장부에 들어가고, 이때부터 청약철회가 안 된다. 받는 일과 표시를 한 묶음으로 한다. */
async function mailClaim(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (!mailId(b)) return fail(400, 'bad', '우편을 찾지 못했어요.');
  const m = await env.DB.prepare("SELECT id, order_id, stars, claimed_at, lock_at, gone_at FROM mail WHERE id = ?1 AND to_user = ?2 AND kind = 'pay'").bind(b.id, user.id).first();
  if (!m || m.gone_at) return fail(400, 'gone', '없는 우편이에요.');
  if (m.claimed_at) return json({ ok: true, again: true, stars: m.stars, paid: await paidOf(env, user.id), unread: await mailUnread(env, user.id) });
  if (m.lock_at) return fail(409, 'busy', '청약철회를 처리하고 있는 우편이에요.');
  const t = Date.now(), open = "EXISTS (SELECT 1 FROM mail WHERE id = ?1 AND claimed_at IS NULL AND lock_at IS NULL AND gone_at IS NULL) AND EXISTS (SELECT 1 FROM orders WHERE id = ?2 AND status = 'paid')";
  const out = await env.DB.batch([
    env.DB.prepare(`INSERT INTO star_ledger (user_id, amount, kind, source, idem, created) SELECT ?3, ?4, 'credit', ?2, ?5, ?6 WHERE ${open} ON CONFLICT(idem) DO NOTHING`)
      .bind(m.id, m.order_id, user.id, m.stars, `order:${m.order_id}`, t),
    env.DB.prepare('UPDATE orders SET claimed_at = ?2 WHERE id = ?1 AND claimed_at IS NULL AND EXISTS (SELECT 1 FROM star_ledger WHERE idem = ?3)').bind(m.order_id, t, `order:${m.order_id}`),
    env.DB.prepare('UPDATE mail SET claimed_at = ?2, read_at = COALESCE(read_at, ?2) WHERE id = ?1 AND claimed_at IS NULL AND EXISTS (SELECT 1 FROM star_ledger WHERE idem = ?3)').bind(m.id, t, `order:${m.order_id}`),
  ]);
  if (!out[2].meta.changes) return fail(409, 'gone', '받을 수 없는 우편이에요. 결제가 취소되었는지 확인해 주세요.');
  return json({ ok: true, stars: m.stars, paid: await paidOf(env, user.id), unread: await mailUnread(env, user.id) });
}
/** 청약철회 (보호자 확인 덧셈을 거친다). 받지 않은 별 우편만, 결제한 날부터 7일 안에.
    먼저 우편을 잠가 그동안 받기를 막고, 결제 서버에 카드 취소를 맡긴다. 결제 서버가 취소 뒤 /api/admin/pay/refund 로 장부를 적는다. */
async function mailWithdraw(req, env, user) {
  if (!env.ADMIN_TOKEN) return payOff();
  const b = await req.json().catch(() => ({}));
  if (!mailId(b)) return fail(400, 'bad', '우편을 찾지 못했어요.');
  const bad = await checkGate(env, user, b.gate);
  if (bad) return bad;
  const m = await env.DB.prepare("SELECT id, order_id, claimed_at, lock_at, gone_at FROM mail WHERE id = ?1 AND to_user = ?2 AND kind = 'pay'").bind(b.id, user.id).first();
  if (!m || m.gone_at) return fail(400, 'gone', '없는 우편이에요.');
  if (m.claimed_at) return fail(409, 'claimed', '우편을 받은 뒤에는 청약철회를 할 수 없어요.');
  const o = await orderOf(env, m.order_id);
  if (!o || o.status !== 'paid') return fail(409, 'state', '청약철회할 수 없는 주문이에요.');
  if ((o.channel || 'web') !== 'web') return fail(409, 'store', `앱에서 결제한 것은 ${o.channel === 'apple' ? '앱스토어' : '구글 플레이'}에서 환불을 신청해 주세요.`);
  if (Date.now() - o.paid_at > REFUND_DAYS * DAY) return fail(409, 'late', `청약철회는 결제한 날부터 ${REFUND_DAYS}일 안에만 할 수 있어요. 고객센터로 알려 주세요.`);
  const lock = await env.DB.prepare('UPDATE mail SET lock_at = ?2 WHERE id = ?1 AND claimed_at IS NULL AND lock_at IS NULL AND gone_at IS NULL').bind(m.id, Date.now()).run();
  if (!lock.meta.changes) return fail(409, 'busy', '이미 처리하고 있어요. 잠시 뒤에 다시 열어 보세요.');
  let r, data = null;
  try {
    r = await fetch(`${backend(env) || 'https://api.todayhero.co.kr'}/api/game/pay/withdraw`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ADMIN_TOKEN}` }, body: JSON.stringify({ orderNo: m.order_id }),
    });
    data = await r.json().catch(() => null);
  } catch (e) {
    r = null;
  }
  const now = await orderOf(env, m.order_id);
  if (now && now.status === 'refunded') return json({ ok: true, won: now.refund_won, unread: await mailUnread(env, user.id) });
  if (r && r.ok && data && data.status === 'REFUNDED') { // 카드 취소는 됐는데 장부 적기가 늦은 때 — 여기서 적는다
    await refundOrder(env, now, now.won, now.stars);
    return json({ ok: true, won: now.won, unread: await mailUnread(env, user.id) });
  }
  if (r && (r.status === 400 || r.status === 409)) { // 취소가 확실히 안 된 때만 잠금을 푼다
    await env.DB.prepare('UPDATE mail SET lock_at = NULL WHERE id = ?1').bind(m.id).run();
    return fail(409, 'refuse', (data && data.message) || '청약철회를 하지 못했어요. 고객센터로 알려 주세요.');
  }
  console.log('withdraw', m.order_id, r && r.status, JSON.stringify(data).slice(0, 200));
  return fail(502, 'pending', '청약철회를 처리하는 중이에요. 결과가 늦어지면 고객센터로 알려 주세요.');
}
async function mailNick(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const nick = String(b.nick || '').trim();
  if (!NICK.test(nick)) return fail(400, 'nick', '우편 이름은 한글·영어·숫자 2~8자로 적어 주세요.');
  if (badText(nick)) return fail(400, 'nick', '다른 이름으로 지어 볼까요?');
  if (await bump(env, `nk:${user.id}:${dayKey()}`, 2 * DAY) > 5) return fail(429, 'many', '오늘은 이름을 더 바꿀 수 없어요.');
  try {
    await env.DB.prepare('UPDATE users SET nick = ?2 WHERE id = ?1').bind(user.id, nick).run();
  } catch (e) {
    if (/UNIQUE/i.test(String(e && e.message || e))) return fail(409, 'taken', '이미 다른 친구가 쓰는 이름이에요. 뒤에 숫자를 붙여 볼까요?');
    throw e;
  }
  return json({ ok: true, nick });
}
const userByNick = (env, nick) => (NICK.test(nick) ? env.DB.prepare('SELECT id, nick, mail_off FROM users WHERE nick = ?1').bind(nick).first() : Promise.resolve(null));
/** 친구 추가(add) · 빼기(remove = 받지 않기). 친구 신청 거절도 remove 다. */
async function mailFriend(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const op = b.op === 'remove' ? 'remove' : 'add', them = await userByNick(env, String(b.nick || '').trim());
  if (!them) return fail(404, 'nobody', '그런 우편 이름을 가진 친구가 없어요. 글자를 다시 확인해 주세요.');
  if (them.id === user.id) return fail(400, 'self', '나는 친구로 추가할 수 없어요.');
  if (op === 'add') {
    if (!await nickOf(env, user.id)) return fail(400, 'nonick', '먼저 내 우편 이름을 지어 주세요.');
    if (await bump(env, `fa:${user.id}:${dayKey()}`, 2 * DAY) > 20) return fail(429, 'many', '오늘은 친구를 더 추가할 수 없어요.');
  }
  await env.DB.prepare('INSERT INTO friends (user_id, friend_id, state, created) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user_id, friend_id) DO UPDATE SET state = ?3')
    .bind(user.id, them.id, op === 'add' ? 1 : 2, Date.now()).run();
  const back = await env.DB.prepare('SELECT state FROM friends WHERE user_id = ?1 AND friend_id = ?2').bind(them.id, user.id).first();
  return json({ ok: true, nick: them.nick, mutual: op === 'add' && !!back && back.state === 1 });
}
async function mailSend(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const them = await userByNick(env, String(b.to || '').trim());
  if (!them) return fail(404, 'nobody', '그런 친구가 없어요.');
  const me = await env.DB.prepare('SELECT nick, mail_off FROM users WHERE id = ?1').bind(user.id).first();
  if (!me || !me.nick) return fail(400, 'nonick', '먼저 내 우편 이름을 지어 주세요.');
  if (me.mail_off) return fail(403, 'off', '보호자가 친구 우편을 꺼 두었어요.');
  const both = await env.DB.prepare('SELECT COUNT(*) AS n FROM friends WHERE ((user_id = ?1 AND friend_id = ?2) OR (user_id = ?2 AND friend_id = ?1)) AND state = 1').bind(user.id, them.id).first();
  if (!both || both.n < 2) return fail(403, 'friend', `${them.nick}도 나를 친구로 추가해야 우편을 주고받을 수 있어요.`);
  if (them.mail_off) return fail(403, 'their', '지금은 이 친구에게 우편을 보낼 수 없어요.');
  const body = String(b.body || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, MAIL_LEN);
  const sticker = STICKERS.includes(b.sticker) ? b.sticker : '';
  if (!body && !sticker) return fail(400, 'empty', '스티커나 글을 하나 골라 주세요.');
  const why = mailBlock(body);
  if (why) return fail(400, 'block', why);
  if (await bump(env, `ms:${user.id}:${dayKey()}`, 2 * DAY) > POST_DAY) return fail(429, 'many', '오늘은 우편을 많이 보냈어요. 내일 또 보내요!');
  await env.DB.prepare("INSERT INTO mail (to_user, from_user, kind, body, sticker, created) VALUES (?1, ?2, 'msg', ?3, ?4, ?5)").bind(them.id, user.id, body, sticker, Date.now()).run();
  return json({ ok: true, to: them.nick });
}
async function mailDelete(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (!mailId(b)) return fail(400, 'bad', '우편을 찾지 못했어요.');
  // 받지 않은 별 우편은 지울 수 없다(받거나 청약철회만)
  await env.DB.prepare("UPDATE mail SET gone_at = ?3 WHERE id = ?1 AND to_user = ?2 AND (kind = 'msg' OR claimed_at IS NOT NULL)").bind(b.id, user.id, Date.now()).run();
  return json({ ok: true, unread: await mailUnread(env, user.id) });
}
/** 친구 우편 신고(🚩): 적어 두고, 그 친구는 바로 '받지 않기'로 — 더 우편을 못 보낸다. 우편은 받은 함에서 사라진다. (migrations/0009) */
const REPORT_WHY = ['bad', 'scary', 'stranger', 'other'];
async function mailReport(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (!mailId(b)) return fail(400, 'bad', '우편을 찾지 못했어요.');
  const reason = REPORT_WHY.includes(b.reason) ? b.reason : 'other';
  const m = await env.DB.prepare("SELECT id, from_user, body, sticker, created FROM mail WHERE id = ?1 AND to_user = ?2 AND kind = 'msg'").bind(b.id, user.id).first();
  if (!m) return fail(400, 'gone', '없는 우편이에요.');
  if (await bump(env, `mr:${user.id}:${dayKey()}`, 2 * DAY) > 20) return fail(429, 'many', '오늘은 더 신고할 수 없어요. 고객센터로 알려 주세요.');
  const t = Date.now(), q = [
    env.DB.prepare('INSERT INTO mail_reports (mail_id, reporter, reported, reason, body, sticker, sent_at, created) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) ON CONFLICT(mail_id) DO NOTHING')
      .bind(m.id, user.id, m.from_user, reason, m.body, m.sticker, m.created, t),
    env.DB.prepare('UPDATE mail SET gone_at = ?2, read_at = COALESCE(read_at, ?2) WHERE id = ?1').bind(m.id, t),
  ];
  if (m.from_user) q.push(env.DB.prepare('INSERT INTO friends (user_id, friend_id, state, created) VALUES (?1, ?2, 2, ?3) ON CONFLICT(user_id, friend_id) DO UPDATE SET state = 2').bind(user.id, m.from_user, t));
  try { await env.DB.batch(q); } catch (e) { if (noTable(e)) return fail(503, 'off', '아직 준비되지 않았어요.'); throw e; }
  return json({ ok: true, unread: await mailUnread(env, user.id) });
}
/** AI 가 그린 내 캐릭터 그림 신고 { hero, reason }. 우편 신고와 같은 표에 적어 관리자 화면의 같은 목록에서 본다.
    우편이 아니므로 mail_id 는 음수(겹치지 않는 값), 보낸 계정은 비운다. 글 앞의 '[AI 그림]' 으로 구분한다. */
const ART_WHY = { bad: '이상하거나 나쁜 그림', scary: '무섭거나 싫은 그림', other: '다른 이유' };
async function artReport(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const reason = Object.prototype.hasOwnProperty.call(ART_WHY, b.reason) ? b.reason : 'other';
  const hero = String(b.hero || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 40);
  if (await bump(env, `ar:${user.id}:${dayKey()}`, 2 * DAY) > 10) return fail(429, 'many', '오늘은 더 신고할 수 없어요. 고객센터로 알려 주세요.');
  const t = Date.now();
  try {
    await env.DB.prepare('INSERT INTO mail_reports (mail_id, reporter, reported, reason, body, sticker, sent_at, created) VALUES (?1, ?2, NULL, ?3, ?4, NULL, ?5, ?5)')
      .bind(-(t * 1000 + Math.floor(Math.random() * 1000)), user.id, reason, `[AI 그림] ${ART_WHY[reason]} · 캐릭터 ${hero}`, t).run();
  } catch (e) { if (noTable(e)) return fail(503, 'off', '아직 준비되지 않았어요. 고객센터로 알려 주세요.'); throw e; }
  return json({ ok: true });
}
/** 관리자: 신고 처리 { id, op: 'done' | 'mute' } — mute 는 보낸 계정의 친구 우편을 끈다(보호자 끄기와 같은 칸) */
async function adminMailReport(req, env) {
  if (!await isAdmin(req, env)) return fail(404, 'none', '없는 주소예요.');
  const b = await req.json().catch(() => ({}));
  if (!Number.isInteger(b.id)) return fail(400, 'bad', '신고를 찾지 못했어요.');
  const r = await env.DB.prepare('SELECT id, reported FROM mail_reports WHERE id = ?1').bind(b.id).first();
  if (!r) return fail(400, 'none', '없는 신고예요.');
  const op = b.op === 'mute' ? 'mute' : 'done', t = Date.now(), q = [env.DB.prepare('UPDATE mail_reports SET handled_at = ?2, action = ?3 WHERE id = ?1').bind(r.id, t, op)];
  if (op === 'mute' && r.reported) q.push(env.DB.prepare('UPDATE users SET mail_off = 1 WHERE id = ?1').bind(r.reported));
  await env.DB.batch(q);
  return json({ ok: true, op });
}
/** 보호자 화면: 친구 우편 켜기·끄기 */
async function mailSetOff(req, env, user) {
  const b = await req.json().catch(() => ({}));
  await env.DB.prepare('UPDATE users SET mail_off = ?2 WHERE id = ?1').bind(user.id, b.off ? 1 : 0).run();
  return json({ ok: true, off: !!b.off });
}

// ── 어린이집 번호 (gift_codes.js) ──
// 어린이집 한 곳에 번호 하나. 그 번호를 넣은 계정은 이야기 이용권을 정해진 날수만큼 한 번 받는다. 어린이집처럼 같은 와이파이를 쓰는 곳에서 막히지 않게,
// 맞는 번호를 가지고 가입하면 '같은 곳에서 하루 5명' 제한을 받지 않는다(대신 번호마다 정한 인원까지만 센다).
// 어느 계정이 어느 번호를 썼는지는 적지 않는다(아이가 다니는 곳을 남기지 않으려고). 번호마다 쓴 횟수와, 계정이 이미 받았다는 표시만 둔다.
const GIFT_SQL = ['CREATE TABLE IF NOT EXISTS gift_use (no INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0)',
  'CREATE TABLE IF NOT EXISTS gift_user (user_id INTEGER PRIMARY KEY, at INTEGER NOT NULL)'];
const GIFT_BAD = '번호가 맞지 않거나 기한이 지났어요. 안내문에 적힌 번호를 다시 봐 주세요.', GIFT_TRY = 30;
async function withGift(env, fn) {
  try { return await fn(); } catch (e) {
    if (!noTable(e)) throw e;
    await env.DB.batch(GIFT_SQL.map((q) => env.DB.prepare(q)));
    return fn();
  }
}
const giftText = (v) => String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
/** 쓸 수 있는 번호면 그 줄을, 아니면 null. 틀린 번호는 한 곳에서 하루 GIFT_TRY 번까지만 받는다(찍어 맞히지 못하게). */
async function giftOf(req, env, raw) {
  const code = giftText(raw), k = `gf:${req.headers.get('cf-connecting-ip') || 'local'}:${dayKey()}`;
  if (!code || (await count(env, [k]))[0] >= GIFT_TRY) return null;
  const hash = await sha(`hero-gift:${code}`), g = GIFTS.find((x) => x.hash === hash);
  if (g && Date.now() < Date.parse(`${g.until}T23:59:59+09:00`)) return g;
  await bump(env, k, 2 * DAY);
  return null;
}
/** 번호를 가지고 가입하는 사람인가: 번호마다 하루에 정한 인원까지 가입 제한을 풀어 준다 */
const giftJoin = async (env, g) => !!g && await bump(env, `gs:${g.no}:${dayKey()}`, 2 * DAY) <= g.max;
/** 로그인한 계정에 이용권을 준다 (계정마다 한 번) */
async function giftRedeem(req, env, user) {
  const b = await req.json().catch(() => ({})), g = await giftOf(req, env, b.code), t = Date.now();
  if (!g) return fail(400, 'gift', GIFT_BAD);
  return withGift(env, async () => {
    const mine = await env.DB.prepare('INSERT INTO gift_user (user_id, at) VALUES (?1, ?2) ON CONFLICT(user_id) DO NOTHING').bind(user.id, t).run();
    if (!mine.meta.changes) return fail(409, 'gift-used', '이 계정은 이미 어린이집 번호로 이용권을 받았어요.');
    try {
      const use = await env.DB.prepare('INSERT INTO gift_use (no, n) VALUES (?1, 1) ON CONFLICT(no) DO UPDATE SET n = n + 1 WHERE n < ?2').bind(g.no, g.max).run();
      if (!use.meta.changes) {
        await env.DB.prepare('DELETE FROM gift_user WHERE user_id = ?1').bind(user.id).run();
        return fail(409, 'gift-full', '이 번호는 정한 인원이 모두 썼어요. 어린이집에 알려 주세요.');
      }
      await env.DB.batch([env.DB.prepare('INSERT INTO user_pay (user_id) VALUES (?1) ON CONFLICT(user_id) DO NOTHING').bind(user.id),
        env.DB.prepare('UPDATE user_pay SET premium_until = MAX(premium_until, ?2) + ?3 WHERE user_id = ?1').bind(user.id, t, g.days * DAY)]);
    } catch (e) { // 주지 못했으면 받았다는 표시도 지운다
      await env.DB.prepare('DELETE FROM gift_user WHERE user_id = ?1').bind(user.id).run().catch(() => null);
      throw e;
    }
    return json({ ok: true, days: g.days, pass: (await payRow(env, user.id)).premium_until || 0 });
  });
}

const LOGIN = /^[a-z0-9_]{4,20}$/, HASH = /^[0-9a-f]{64}$/;
async function signup(req, env) {
  const b = await req.json().catch(() => ({}));
  const login = String(b.login || '').toLowerCase();
  if (!LOGIN.test(login)) return fail(400, 'login', '아이디는 영문 소문자·숫자 4~20자로 적어 주세요.');
  if (!HASH.test(b.hash || '')) return fail(400, 'password', '비밀번호를 다시 적어 주세요.');
  if (b.agree !== true) return fail(400, 'agree', '보호자 동의가 필요해요.');
  const ip = req.headers.get('cf-connecting-ip') || 'local', gift = b.gift ? await giftOf(req, env, b.gift) : null;
  if (b.gift && !gift) return fail(400, 'gift', GIFT_BAD);
  if (!await giftJoin(env, gift) && await bump(env, `su:${ip}:${dayKey()}`, 2 * DAY) > num(env.SIGNUP_IP_DAY, 5)) return fail(429, 'many', '오늘은 더 가입할 수 없어요. 내일 다시 해 주세요.');
  const salt = rand(16);
  let row;
  try {
    row = await env.DB.prepare('INSERT INTO users (login, salt, hash, created, need_verify) VALUES (?1, ?2, ?3, ?4, ?5) RETURNING id, login, gen_total, premium, sheets, sheet_tries, verified_at, need_verify')
      .bind(login, salt, await sha(`${salt}:${b.hash}`), Date.now(), idOn(env) ? 1 : 0).first();
  } catch (e) {
    if (/no such column/i.test(String(e && e.message || e))) throw e;
    return fail(409, 'taken', '이미 있는 아이디예요. 다른 아이디를 적어 주세요.');
  }
  await env.DB.prepare('DELETE FROM counters WHERE exp < ?1').bind(Date.now()).run();
  return me(env, row, { 'set-cookie': await openSession(env, row.id, 'signup') });
}
async function login(req, env) {
  const b = await req.json().catch(() => ({}));
  const id = String(b.login || '').toLowerCase();
  if (!LOGIN.test(id) || !HASH.test(b.hash || '')) return fail(401, 'wrong', '아이디나 비밀번호가 맞지 않아요.');
  const k = `lf:${id}:${Math.floor(Date.now() / 900000)}`;
  if ((await count(env, [k]))[0] >= 10) return fail(429, 'many', '여러 번 틀렸어요. 15분 뒤에 다시 해 주세요.');
  const row = await env.DB.prepare("SELECT id, login, salt, hash, gen_total, premium, sheets, sheet_tries, provider, label, verified_at, need_verify, (hash = '-') AS nopw FROM users WHERE login = ?1").bind(id).first();
  if (!row || row.hash !== await sha(`${row.salt}:${b.hash}`)) {
    await bump(env, k, 3600000);
    return fail(401, 'wrong', '아이디나 비밀번호가 맞지 않아요.');
  }
  return me(env, row, { 'set-cookie': await openSession(env, row.id, 'login') });
}
async function logout(req, env) {
  const token = cookieOf(req);
  if (token) await env.DB.prepare('DELETE FROM sessions WHERE token = ?1').bind(await sha(token)).run();
  return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) });
}

// ── 간편가입 (구글 · 카카오) ──
// 홈페이지 서버(api.todayhero.co.kr)의 간편 로그인을 빌려 쓴다. 차례:
//   ① /api/social/start   — 한 번 쓸 값(state)을 적고 쿠키에 넣은 뒤 홈페이지 서버의 로그인으로 보낸다
//   ② 홈페이지 서버        — 구글·카카오 로그인을 마치면 짧은 코드(2분, 한 번)를 붙여 ③으로 돌려보낸다
//   ③ /api/social/callback — 쿠키의 state 와 맞는지 보고, 비밀 값(ADMIN_TOKEN)으로 코드를 "누구인지"로 바꿔 와서 로그인시킨다
// 처음 온 사람은 새 계정을 만든다(보호자 동의에 표시한 때에만). 계정 아이디는 안에서만 쓰는 값(g_…, k_…)이고 화면에는 가린 이름(label)을 보여 준다.
const SOCIAL = { google: '구글', kakao: '카카오' };
const STATE_MS = 600000;
const backend = (env) => String(env.PAY_BACKEND || '').replace(/\/+$/, '');
const stateCookie = (v, age) => `hss=${v}; Path=/api/social; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;
const stateOf = (req) => { const m = /(?:^|;\s*)hss=([0-9a-f]{48})/.exec(req.headers.get('cookie') || ''); return m ? m[1] : ''; };
const goto = (to, cookies) => { const h = new Headers({ location: to, 'cache-control': 'no-store' }); (cookies || []).forEach((c) => h.append('set-cookie', c)); return new Response(null, { status: 302, headers: h }); };
const maskMail = (email) => { const at = email.indexOf('@'); return at > 0 ? `${email.slice(0, Math.min(2, at))}***${email.slice(at)}` : ''; };
const maskId = (login) => `${String(login).slice(0, 2)}***`;
/** 화면에 보여 줄 가린 이름: 구글 · ab***@gmail.com / 카카오 · 김** */
function labelOf(who) {
  const mail = maskMail(String(who.email || '')), name = String(who.name || '').trim();
  return `${SOCIAL[who.provider]} · ${mail || (name ? `${[...name][0]}**` : '회원')}`.slice(0, 80);
}
let provCache = { t: 0, v: null };
/** 홈페이지 서버에 켜져 있는 간편 로그인. 5분쯤 기억한다. 서버끼리 쓰는 값이 없으면 모두 꺼진 것으로 본다. */
async function providers(env) {
  if (!env.ADMIN_TOKEN || !backend(env)) return { google: false, kakao: false };
  if (provCache.v && Date.now() - provCache.t < 300000) return provCache.v;
  let v = { google: false, kakao: false };
  try {
    const r = await fetch(`${backend(env)}/api/auth/providers`, { headers: { accept: 'application/json' } });
    if (r.ok) { const d = await r.json(); v = { google: d.google === true, kakao: d.kakao === true }; provCache = { t: Date.now(), v }; }
  } catch (e) { /* 못 읽으면 꺼진 것으로 */ }
  return v;
}
async function newState(env, provider, userId, agree, app) {
  const state = rand(24);
  await env.DB.prepare('DELETE FROM social_state WHERE created < ?1').bind(Date.now() - STATE_MS).run();
  if (app) { try { await env.DB.prepare('INSERT INTO social_state (state, provider, user_id, agree, created, app) VALUES (?1, ?2, ?3, ?4, ?5, ?6)').bind(state, provider, userId || null, agree ? 1 : 0, Date.now(), app).run(); return state; } catch (e) { if (!noColumn(e)) throw e; } } // 0010 전이면 앱 표시 없이
  await env.DB.prepare('INSERT INTO social_state (state, provider, user_id, agree, created) VALUES (?1, ?2, ?3, ?4, ?5)').bind(state, provider, userId || null, agree ? 1 : 0, Date.now()).run();
  return state;
}
const startUrl = (env, provider, state) => `${backend(env)}/api/game/login/start?provider=${provider}&state=${state}`;
/** ① 간편 로그인 시작 (브라우저가 이 주소로 넘어온다) */
async function socialStart(req, env, url) {
  const provider = url.searchParams.get('provider') || '';
  if (!SOCIAL[provider] || !(await providers(env))[provider]) return goto('/?social=off');
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  if (await bump(env, `so:${ip}:${dayKey()}`, 2 * DAY) > 60) return goto('/?social=many');
  const app = /^[0-9a-f]{64}$/.test(url.searchParams.get('app') || '') ? url.searchParams.get('app') : null; // 앱에서 휴대폰 브라우저로 연 로그인
  const state = await newState(env, provider, null, url.searchParams.get('agree') === '1', app);
  const gift = await giftOf(req, env, url.searchParams.get('gift')); // 어린이집 번호를 가지고 시작했다는 표시(돌아왔을 때 가입 제한을 푼다)
  if (gift) await bump(env, `gt:${state}:${gift.no}`, STATE_MS);
  return goto(startUrl(env, provider, state), [stateCookie(state, STATE_MS / 1000)]);
}
/** 아이디·비밀번호 계정에 간편 로그인을 잇기: 계정 비밀번호를 다시 적으면 시작 주소를 돌려준다. 계정을 저절로 합치는 일은 없다. */
async function socialLink(req, env, user) {
  const b = await req.json().catch(() => ({}));
  const provider = String(b.provider || '');
  if (!SOCIAL[provider] || !(await providers(env))[provider]) return fail(503, 'off', '지금은 이을 수 없어요.');
  if (user.provider) return fail(409, 'linked', '이미 간편 로그인이 이어져 있어요.');
  const k = `pw:${user.id}:${Math.floor(Date.now() / 900000)}`;
  if ((await count(env, [k]))[0] >= 10) return fail(429, 'many', '여러 번 틀렸어요. 15분 뒤에 다시 해 주세요.');
  const row = await env.DB.prepare('SELECT salt, hash FROM users WHERE id = ?1').bind(user.id).first();
  if (!HASH.test(b.hash || '') || !row || row.hash !== await sha(`${row.salt}:${b.hash}`)) {
    await bump(env, k, 3600000);
    return fail(403, 'wrong', '계정 비밀번호가 맞지 않아요.');
  }
  const state = await newState(env, provider, user.id, true);
  return json({ url: startUrl(env, provider, state) }, 200, { 'set-cookie': stateCookie(state, STATE_MS / 1000) });
}
/** ③ 홈페이지 서버에서 돌아왔다 */
async function socialCallback(req, env, url) {
  const clear = stateCookie('', 0), state = url.searchParams.get('state') || '', code = url.searchParams.get('code') || '';
  const back = (why, more) => goto(`/?social=${why}`, [clear].concat(more || []));
  if (!/^[0-9a-f]{48}$/.test(state) || stateOf(req) !== state) return back('fail');
  let row;
  try { row = await env.DB.prepare('DELETE FROM social_state WHERE state = ?1 RETURNING provider, user_id, agree, created, app').bind(state).first(); }
  catch (e) { // migrations/0010 전(social_state.app 칸이 없다): 예전처럼
    if (!noColumn(e)) throw e;
    row = await env.DB.prepare('DELETE FROM social_state WHERE state = ?1 RETURNING provider, user_id, agree, created').bind(state).first();
  }
  if (!row || Date.now() - row.created > STATE_MS) return back('fail');
  // 끝내기: 브라우저면 세션 쿠키를 주고 게임으로, 앱에서 연 로그인이면 한 번 쓰는 번호를 들고 앱으로 돌아간다
  const end = async (why, uid) => {
    if (!row.app) return back(why, uid ? [await openSession(env, uid, why === 'new' ? 'signup' : 'login')] : []);
    let code = '';
    if (uid) {
      code = rand(24);
      await env.DB.prepare('DELETE FROM app_login WHERE created < ?1').bind(Date.now() - APP_LOGIN_MS).run();
      await env.DB.prepare('INSERT INTO app_login (code, user_id, ch, why, created) VALUES (?1, ?2, ?3, ?4, ?5)').bind(code, uid, row.app, why, Date.now()).run();
    }
    return appReturn(code, why, clear);
  };
  if (url.searchParams.get('error') || !code) return end(url.searchParams.get('error') === 'off' ? 'off' : 'fail');
  if (!env.ADMIN_TOKEN) return end('off');
  let who = null;
  try {
    const r = await fetch(`${backend(env)}/api/game/login/exchange`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ADMIN_TOKEN}` }, body: JSON.stringify({ code, state }),
    });
    if (r.ok) who = await r.json();
  } catch (e) { who = null; }
  if (!who || who.provider !== row.provider || !SOCIAL[who.provider] || !/^[A-Za-z0-9_.:-]{1,120}$/.test(String(who.subject || ''))) return end('fail');
  const subject = String(who.subject), label = labelOf(who);
  const cols = "id, login, gen_total, premium, sheets, sheet_tries, provider, label, verified_at, need_verify, (hash = '-') AS nopw";
  const found = await env.DB.prepare(`SELECT ${cols} FROM users WHERE provider = ?1 AND subject = ?2`).bind(who.provider, subject).first();
  if (row.user_id && row.app) return end('fail'); // 앱에서는 잇기를 하지 않는다
  if (row.user_id) { // 로그인해 있는 계정에 잇기
    const me0 = await whoami(req, env);
    if (!me0 || me0.id !== row.user_id) return back('fail');
    if (found) return back(found.id === me0.id ? 'linked' : 'taken');
    if (me0.provider) return back('linked');
    try { await env.DB.prepare('UPDATE users SET provider = ?1, subject = ?2, label = ?3 WHERE id = ?4 AND provider IS NULL').bind(who.provider, subject, label, me0.id).run(); }
    catch (e) { return back('taken'); }
    return back('linked');
  }
  if (found) {
    if (found.label !== label && found.nopw) await env.DB.prepare('UPDATE users SET label = ?1 WHERE id = ?2').bind(label, found.id).run();
    return end('in', found.id);
  }
  if (!row.agree) return end('agree'); // 처음 온 사람은 보호자 동의에 표시하고 다시
  const ip = req.headers.get('cf-connecting-ip') || 'local';
  const mark = await env.DB.prepare('DELETE FROM counters WHERE k >= ?1 AND k < ?2 RETURNING k').bind(`gt:${state}:`, `gt:${state};`).first();
  const gift = mark ? GIFTS.find((g) => g.no === Number(mark.k.split(':')[2])) : null;
  if (!await giftJoin(env, gift) && await bump(env, `su:${ip}:${dayKey()}`, 2 * DAY) > num(env.SIGNUP_IP_DAY, 5)) return end('many');
  for (let i = 0; i < 4; i++) { // 안에서만 쓰는 아이디가 겹치면 다시 뽑는다
    try {
      const made = await env.DB.prepare('INSERT INTO users (login, salt, hash, created, provider, subject, label, need_verify) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8) RETURNING id')
        .bind(`${who.provider[0]}_${rand(6)}`, rand(16), '-', Date.now(), who.provider, subject, label, idOn(env) ? 1 : 0).first();
      return end('new', made.id);
    } catch (e) {
      const again = await env.DB.prepare('SELECT id FROM users WHERE provider = ?1 AND subject = ?2').bind(who.provider, subject).first();
      if (again) return end('in', again.id); // 두 번 눌러 동시에 온 때
      if (!/unique/i.test(String(e && e.message || e))) throw e;
    }
  }
  return end('fail');
}

// ── 앱 안 간편 로그인 (migrations/0010_app_login.sql) ──
const APP_LOGIN_MS = 5 * 60000, APP_SCHEME = 'kr.co.todayhero.game';
/** 휴대폰 브라우저에서 로그인이 끝났다 → 앱으로 돌아가는 쪽. 안드로이드 크롬은 intent:// 로, 그 밖은 앱 주소로. 저절로 안 넘어가면 단추를 누른다. */
function appReturn(code, why, clear) {
  const q = `code=${code}&why=${encodeURIComponent(why)}`;
  const html = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>히어로 탐험대</title>
<body style="font-family:sans-serif;text-align:center;padding:48px 20px;background:#fff7e6"><h2>${why === 'in' || why === 'new' ? '로그인했어요!' : '로그인하지 못했어요'}</h2>
<p>앱으로 돌아가요.</p><p><a id="go" href="${APP_SCHEME}://login?${q}" style="display:inline-block;padding:14px 26px;border-radius:14px;background:#3fbf8f;color:#fff;text-decoration:none;font-weight:700">앱으로 돌아가기</a></p>
<script>(function(){var a=/Android/i.test(navigator.userAgent)?'intent://login?${q}#Intent;scheme=${APP_SCHEME};package=${APP_SCHEME};end':'${APP_SCHEME}://login?${q}';document.getElementById('go').href=a;location.href=a;})();</script></body>`;
  const h = new Headers({ 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' });
  h.append('set-cookie', clear);
  return new Response(html, { status: 200, headers: h });
}
/** 앱(웹뷰)이 돌아온 번호와 자기만 아는 v 를 보내면 웹뷰에 세션 쿠키를 준다. 번호는 한 번만, 5분 안에만 쓴다. */
async function appLoginFinish(req, env) {
  const b = await req.json().catch(() => ({}));
  const code = String(b.code || ''), v = String(b.v || '');
  if (!/^[0-9a-f]{48}$/.test(code) || !/^[0-9a-f]{64}$/.test(v)) return fail(400, 'bad', '로그인을 마치지 못했어요. 다시 해 주세요.');
  let row;
  try { row = await env.DB.prepare('DELETE FROM app_login WHERE code = ?1 RETURNING user_id, ch, why, created').bind(code).first(); }
  catch (e) { if (noTable(e)) return fail(503, 'off', '아직 준비되지 않았어요.'); throw e; }
  if (!row || Date.now() - row.created > APP_LOGIN_MS || row.ch !== await sha(v)) return fail(400, 'bad', '로그인을 마치지 못했어요. 다시 해 주세요.');
  return json({ ok: true, why: row.why }, 200, { 'set-cookie': await openSession(env, row.user_id, row.why === 'new' ? 'signup' : 'login') });
}

// ── 본인인증 (포트원) ──
// 인증 창은 브라우저가 띄우고, 끝나면 받은 번호(imp_uid)를 여기로 보낸다. 진짜인지는 홈페이지 서버가 포트원에 물어 확인하고,
// 여기에는 "인증한 때·성인 여부"만 적는다. 이름·생일·전화번호는 이 서버에 오지 않는다.
let idvCache = { t: 0, v: null };
async function identityConfig(env) {
  if (!idOn(env) || !backend(env)) return { required: false, configured: false, impCode: null };
  if (idvCache.v && Date.now() - idvCache.t < 300000) return idvCache.v;
  let v = { required: true, configured: false, impCode: null };
  try {
    const r = await fetch(`${backend(env)}/api/identity/config`, { headers: { accept: 'application/json' } });
    if (r.ok) { const d = await r.json(); v = { required: true, configured: d.required === true && d.configured === true && !!d.impCode, impCode: d.impCode || null }; idvCache = { t: Date.now(), v }; }
  } catch (e) { /* 못 읽으면 준비 중으로 */ }
  return v;
}
async function identityVerify(req, env, user) {
  if (!idOn(env) || !env.ADMIN_TOKEN) return fail(503, 'off', '본인인증이 아직 준비되지 않았어요.');
  const b = await req.json().catch(() => ({}));
  const impUid = String(b.impUid || '');
  if (!/^[A-Za-z0-9_-]{4,80}$/.test(impUid)) return fail(400, 'bad', '본인인증을 다시 해 주세요.');
  if (await bump(env, `iv:${user.id}:${dayKey()}`, 2 * DAY) > 10) return fail(429, 'many', '오늘은 더 할 수 없어요. 내일 다시 해 주세요.');
  let r, d;
  try {
    r = await fetch(`${backend(env)}/api/game/identity/verify`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ADMIN_TOKEN}` }, body: JSON.stringify({ login: user.login, impUid }),
    });
    d = await r.json().catch(() => ({}));
  } catch (e) { return fail(502, 'server', '본인인증 서버와 연결되지 않았어요. 잠시 뒤에 다시 해 주세요.'); }
  if (r.ok && d.ok) {
    await env.DB.prepare('UPDATE users SET verified_at = ?1, adult = ?2 WHERE id = ?3').bind(Date.now(), d.adult ? 1 : 0, user.id).run();
    return json({ ok: true });
  }
  if (r.status === 409 && d.error === 'duplicate') { // 같은 사람이 이미 다른 계정으로 가입했다 — 그 계정을 가려서 알려 준다
    const other = await env.DB.prepare('SELECT login, label, provider FROM users WHERE login = ?1').bind(String(d.existing || '')).first();
    const hint = other ? (other.provider && other.label ? other.label : maskId(other.login)) : '';
    return fail(409, 'duplicate', `이미 가입된 분입니다.${hint ? ` (가입한 계정: ${hint})` : ''}`);
  }
  if (r.status === 403 && d.error === 'under14') return fail(403, 'under14', '만 14세 미만은 가입할 수 없어요. 보호자가 본인인증을 해 주세요.');
  if (r.status === 503 || r.status === 404) return fail(503, 'off', '본인인증이 아직 준비되지 않았어요.');
  return fail(400, 'failed', '본인인증을 확인하지 못했어요. 다시 해 주세요.');
}

// ── 캐릭터 저장 ──
async function putHero(req, env, user, id) {
  const text = await req.text();
  if (text.length > MAX_SAVE) return fail(413, 'big', '저장이 너무 커요.');
  let data;
  try { data = JSON.parse(text); } catch (e) { data = null; }
  if (!data || typeof data !== 'object' || !data.hero || typeof data.hero !== 'object') return fail(400, 'bad', '저장을 읽을 수 없어요.');
  delete data.hero.photo; // 사진은 서버에 두지 않는다
  const has = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(id = ?2) AS mine FROM heroes WHERE user_id = ?1').bind(user.id, id).first();
  if (!has.mine && has.n >= MAX_HEROES) return fail(409, 'full', `캐릭터는 ${MAX_HEROES}명까지 만들 수 있어요.`);
  const t = Math.min(num(data.t, Date.now()), Date.now() + 60000);
  await env.DB.prepare('INSERT INTO heroes (user_id, id, data, updated) VALUES (?1, ?2, ?3, ?4) ON CONFLICT(user_id, id) DO UPDATE SET data = ?3, updated = ?4 WHERE updated <= ?4')
    .bind(user.id, id, JSON.stringify(data), t).run();
  return json({ ok: true, t });
}
async function delHero(env, user, id) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM heroes WHERE user_id = ?1 AND id = ?2').bind(user.id, id),
    env.DB.prepare('DELETE FROM art WHERE user_id = ?1 AND hero = ?2').bind(user.id, id),
  ]);
  try { await env.DB.prepare('DELETE FROM reports WHERE user_id = ?1 AND hero = ?2').bind(user.id, id).run(); } catch (e) { if (!noTable(e)) throw e; } // 보호자 기록도 함께 지운다
  return json({ ok: true });
}

// ── 그린 그림 보관 ──
async function putArt(req, env, user, hero, id) {
  const mime = (req.headers.get('content-type') || '').split(';')[0];
  if (!MIME.includes(mime)) return fail(415, 'type', '그림 파일이 아니에요.');
  const body = await req.arrayBuffer();
  if (!body.byteLength || body.byteLength > MAX_ART) return fail(413, 'big', '그림이 너무 커요.');
  // 내 캐릭터의 그림만, 정해진 장수까지만 둔다
  const has = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM heroes WHERE user_id = ?1 AND id = ?2) AS hero, (SELECT COUNT(*) FROM art WHERE user_id = ?1 AND hero = ?2 AND id != ?3) AS n')
    .bind(user.id, hero, id).first();
  if (!has.hero) return fail(404, 'none', '없는 캐릭터예요.');
  if (has.n >= MAX_ART_ROWS) return fail(409, 'full', '그림을 더 둘 수 없어요.');
  const t = Date.now();
  await env.DB.prepare('INSERT INTO art (user_id, hero, id, mime, body, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(user_id, hero, id) DO UPDATE SET mime = ?4, body = ?5, updated = ?6')
    .bind(user.id, hero, id, mime, body, t).run();
  if (id === 'sheet') await env.DB.prepare('UPDATE users SET sheets = sheets + 1 WHERE id = ?1').bind(user.id).run(); // 다 그린 사진 캐릭터를 센다
  return json({ ok: true, v: t.toString(36) });
}
async function getArt(env, user, hero, id) {
  const row = await env.DB.prepare('SELECT mime, body FROM art WHERE user_id = ?1 AND hero = ?2 AND id = ?3').bind(user.id, hero, id).first();
  if (!row) return fail(404, 'none', '그림이 없어요.');
  const body = row.body instanceof ArrayBuffer || ArrayBuffer.isView(row.body) ? row.body : new Uint8Array(row.body);
  return new Response(body, { headers: { 'content-type': row.mime, 'cache-control': 'private, max-age=31536000, immutable' } });
}
// ── 게스트 ──
// 로그인하지 않은 사람이 "게스트로 시작하기"로 들어오면 GUEST_LOGIN 계정의 캐릭터 그림으로 논다(한글 자음·모음·기초 한글, 영어 기초, 단짝 키우기만).
// 내보내는 것은 주인공 그림(hero_*)뿐이다 — 이름·사진·이야기 장면(cut_*)·원본 시트(sheet)는 내보내지 않는다.
const GUEST_ART = /^hero_[a-z0-9_]{1,24}$/;
async function guestHero(env) {
  const login = String(env.GUEST_LOGIN || '').trim();
  if (!login) return null;
  const { results } = await env.DB.prepare('SELECT h.user_id AS uid, h.id AS hid, h.data AS data FROM heroes h JOIN users u ON u.id = h.user_id WHERE u.login = ?1 ORDER BY h.updated DESC')
    .bind(login).all();
  for (const r of results) {
    let d = null;
    try { d = JSON.parse(r.data); } catch (e) { continue; }
    if (d && d.art && d.art.hero_down_0) return { uid: r.uid, hid: r.hid, art: d.art };
  }
  return null;
}
async function guestInfo(env) {
  const g = await guestHero(env);
  if (!g) return json({ art: null }, 200, { 'cache-control': 'public, max-age=300' });
  const art = {};
  Object.keys(g.art).forEach((k) => {
    const a = g.art[k];
    if (!GUEST_ART.test(k) || !a || typeof a.src !== 'string') return;
    const v = (a.src.match(/[?&]v=([A-Za-z0-9_-]{1,20})/) || [])[1] || '1';
    art[k] = { src: `/api/guest/art/${k}?v=${v}`, w: a.w, h: a.h };
  });
  return json({ art }, 200, { 'cache-control': 'public, max-age=300' });
}
async function guestArt(env, id) {
  if (!GUEST_ART.test(id)) return fail(404, 'none', '그림이 없어요.');
  const g = await guestHero(env);
  if (!g) return fail(404, 'none', '그림이 없어요.');
  const row = await env.DB.prepare('SELECT mime, body FROM art WHERE user_id = ?1 AND hero = ?2 AND id = ?3').bind(g.uid, g.hid, id).first();
  if (!row) return fail(404, 'none', '그림이 없어요.');
  const body = row.body instanceof ArrayBuffer || ArrayBuffer.isView(row.body) ? row.body : new Uint8Array(row.body);
  return new Response(body, { headers: { 'content-type': row.mime, 'cache-control': 'public, max-age=86400' } });
}
/** 사진으로 다시 그릴 때: 그 캐릭터의 예전 그림을 모두 지운다 */
async function clearArt(env, user, hero) {
  await env.DB.prepare('DELETE FROM art WHERE user_id = ?1 AND hero = ?2').bind(user.id, hero).run();
  return json({ ok: true });
}

// ── 그림 주문서 (tools/ep1_art.py 의 글을 아이 누구에게나 맞게 고친 것) ──
const PRO = 'gemini-3-pro-image';
// 그림마다 모델을 나눠 쓴다 (2026-12-21 원가 절감. 장당 약 190원 · 95원 · 48원).
//   PRO  : 기준 그림(sheet)과 이야기 핵심 장면 — 아이를 닮게 그리는 곳
//   MID  : 옷 입은 앞모습 — 얼굴이 크게 보인다
//   LITE : 걷는 모습 · 응원 · 옷의 옆·뒷모습 — 기준 그림을 그대로 옮겨 그리면 되는 작은 그림
// 아래 모델이 사라지거나 막히면(400·404) PRO 로 한 번 더 그린다.
const MID = 'gemini-3.1-flash-image', LITE = 'gemini-3.1-flash-lite-image';
const modelOf = (env, kind) => (kind === 'sheet' || kind.startsWith('cut_') ? env.IMAGE_MODEL || PRO
  : kind === 'suit' ? env.IMAGE_MODEL_MID || MID : env.IMAGE_MODEL_LITE || LITE);
const STYLE = 'Polished 2D casual online MMORPG game art, the look of a top-tier cute Korean side-scrolling online RPG: '
  + 'adorable chibi characters with big heads and big sparkling eyes, clean confident dark-brown outlines, '
  + 'vivid saturated colors, smooth cel shading with soft gradients and crisp highlights, professional game-studio finish. '
  + 'No text, no letters, no numbers, no watermark, no logo, no UI.';
const KEY_BG = {
  green: 'on a perfectly flat, uniform, pure chroma-key green (#00FF00) background',
  magenta: 'on a perfectly flat, uniform, pure chroma-key magenta (#FF00FF) background',
};
const sprite = (bg = 'green') => `Exactly one subject, full body completely inside the frame, centered, ${KEY_BG[bg]}. No ground, no floor, no cast shadow, `
  + 'no glow or halo around the subject, no other objects, generous empty margin on every side.';
const ROW = (n, bg = 'green') => `The ${n} figures are the same size, stand in one row with their feet on the same line, and are clearly separated from each other by wide empty gaps - `
  + `they never touch or overlap. The whole picture is ${KEY_BG[bg]}. No ground, no floor, no cast shadows, no glow or halo, no labels, no frames, no other objects. `
  + 'Each figure has exactly two arms, two legs and five fingers per hand.';
const KID = 'the child hero from the character reference sheet (the FIRST reference image): the SAME child, with exactly the same face, eyes, eyebrows, nose, smile, '
  + 'skin tone, hairstyle, hair length and hair color, and the same chibi proportions (about 2.5 heads tall)';
const OUTFIT = 'a bright blue hero suit with a yellow star badge on the chest, a short red cape, red boots';
const HERO = `${KID}, wearing the same hero outfit - ${OUTFIT}`;
const PJS = `${KID}, wearing light-blue pajamas with yellow stars`;
const CUT = `${STYLE} Full-screen story cutscene illustration for a kids adventure game, cinematic composition, rich detailed painted background, warm inviting light. `
  + 'Keep the main characters in the upper two thirds of the picture; the bottom quarter is calm and uncluttered (a dialogue box will cover it) but is still part of the same scene, never a blank band. '
  + 'Absolutely no letters, words, numbers, sound-effect lettering or logos anywhere in the picture, and no characters, costumes or emblems from existing comics, films, cartoons or brands. ';
const ROOM = "a cozy child's bedroom with a wooden floor, a star-pattern rug, a window with blue curtains, three small framed wall pictures (a rainbow, a rocket and a shooting star - simple shapes only, no people and no writing), a bookshelf and a teddy bear";
const FOREST = 'a bright enchanted fairy-tale forest with big round trees, giant red mushrooms, flowers and sunbeams';
// 단짝 친구: 생김새, 포탈에서 나오는 모습, 곁에 있는 모습, 기뻐하는 모습
const PALS = {
  byeol: ['Byeol, the small chubby white baby unicorn: white body, pastel rainbow mane and tail (pink, mint, lavender), short golden horn with a tiny glowing star on its tip, golden hooves, rosy cheeks',
    'floats out of the portal', 'floats close by', 'cheers in the air above them'],
  buri: ['Buri, the small round baby dragon: mint-green scales, a cream-colored belly, tiny stubby wings, two small friendly horns, big round eyes, rosy cheeks',
    'flutters out of the portal with its tiny wings flapping', 'hovers close by with its tiny wings flapping', 'cheers in the air above them'],
  kkamnyang: ['Boogi, the small fluffy baby owl: grey-brown feathers, large round eyes with light ring markings that look like round glasses, a tiny tuft of feathers on its head, a small beak (it is an owl bird, never a cat)',
    'flies out of the portal with its little wings spread', 'flutters close by', 'cheers in the air above them'],
  pado: ['Pado, the small cheerful baby dolphin: light sky-blue skin, a pale cream belly, a small shell-shaped marking on its side, an always-smiling mouth',
    'swims out of the portal through the air as if the air were water', 'swims through the air close by, with a few sparkling water droplets around it', 'spins happily in the air above them'],
  choco: ['Choco, the small playful baby monkey: soft brown fur, a cream face and belly, a bright yellow knitted scarf around its neck, a long curly tail',
    'hops out of the portal on its own two feet', 'stands close by on its own two feet (never flying)', 'jumps for joy right beside them'],
};
const SUITS = { // 옷: [입은 모습, 크로마키 색] — hero-adventure/game.js 의 SUITS 와 이름을 맞춘다
  dino: ['a cozy green dinosaur costume onesie: the hood is a cute dinosaur head with little white felt teeth sitting on top of the head, soft yellow spikes down the back, a short dinosaur tail, a cream belly panel', 'magenta'],
  space: ['a white astronaut space suit with blue and orange trim, a small round backpack, big white boots and gloves, and a clear glass bubble helmet with nothing covering the face', 'green'],
  king: ['a little royal costume: a golden crown with red jewels, a long red royal robe with white fur trim over a golden tunic, and a small golden scepter in one hand', 'green'],
  pirate: ['a pirate captain costume: a black pirate hat with gold trim and a red feather (no skull), a red-and-white striped shirt, a dark blue vest, a wide brown belt with a golden buckle, brown boots, and a rolled treasure map in one hand (no eye patch, no weapon)', 'green'],
  wizard: ['a wizard costume: a tall purple pointed hat with yellow stars, a long purple robe with yellow stars and moons, and a wooden magic wand with a glowing yellow star tip in one hand', 'green'],
  chef: ['a chef costume: a tall white chef hat, a white double-breasted chef jacket, a red neckerchief, a red checkered apron, and a wooden spoon in one hand', 'green'],
  hanbok: ['a traditional Korean children\'s hanbok in the style (boy\'s or girl\'s) that suits this child: a sunny yellow jeogori jacket with saekdong sleeves striped in red, yellow, blue and white, a deep navy-blue bottom (baji trousers or a long chima skirt), white socks with traditional shoes', 'magenta'],
  rabbit: ['a fluffy white rabbit costume onesie pajama: the hood has two long upright rabbit ears with pink insides and sits on top of the head, a pale pink belly panel, a round fluffy tail', 'green'],
  knight: ['a little knight costume: shiny silver armor with gold trim, a blue tabard with a yellow star, a silver helmet with a red plume and an open face, and a round blue shield with a yellow star on one arm (no sword, no weapon)', 'green'],
  fire: ['a firefighter costume: a red firefighter helmet with a plain golden badge, a mustard-yellow firefighter jacket and trousers with silver reflective stripes, black boots, and a red fire hose nozzle in one hand', 'green'],
  sport: ['a kids sports outfit: a white short-sleeved athletic T-shirt with a sky-blue stripe on each shoulder and a small yellow star on the chest, sky-blue shorts with white side stripes, white sport socks, white and sky-blue sneakers, and a sky-blue sweatband around the head', 'green'],
};
const VIEWS = { down: 'front view, facing the camera', up: 'back view, seen from behind, facing away from the camera', side: 'side view, facing right' };
const refs = (...names) => ` The reference images are, in order: ${names.map((n, i) => `(${i + 1}) ${n}`).join(', ')}.`;
const SHEET_REF = 'the character reference sheet of the child hero';

/** 그림 종류 → 글·크기·필요한 참조 그림 수. 모르는 종류면 null */
function order(kind, b) {
  const pal = PALS[b.pal] ? b.pal : 'byeol', [palIs, palOut, palBy, palCheer] = PALS[pal];
  const PAL = `${palIs} (the animal friend in the reference image)`;
  const walk = /^walk_(down|up|side)$/.exec(kind);
  if (kind === 'sheet') {
    return { n: 1, aspect: '16:9', size: '2K', prompt: `${STYLE} You are given a photo of a real young child. Turn this child into the hero character of a kids adventure game. `
      + 'It must look STRONGLY and recognizably like the SAME specific child, so that the parents recognize their child at first glance: keep the child\'s real face shape and cheeks, '
      + 'real eye shape and eye color, eyebrows, nose, mouth and smile, skin tone, and the real hairstyle, hair length and hair color exactly as in the photo '
      + '(glasses only if the child wears them in the photo). Do not change how old the child looks or whether the child looks like a girl or a boy. '
      + 'If several people are in the photo, draw only the child who is most prominent. '
      + 'Chibi proportions about 2.5 heads tall, but the face must stay this child, not a generic cute face with huge round eyes. '
      + `Outfit: ${OUTFIT}. `
      + 'Character reference sheet with exactly three full-body drawings of the same character standing still in a relaxed happy idle pose with the arms at the sides, from left to right: '
      + `front view facing the camera, side view facing right, and back view seen from behind. ${ROW('three')}` };
  }
  if (walk) {
    const v = VIEWS[walk[1]];
    if (walk[1] === 'up') { // 뒷모습은 비스듬히 그려지기 쉬워서 따로 꼼꼼히 적는다
      return { n: 2, aspect: '3:2', size: '1K', prompt: `${STYLE} Game character sprite sheet of ${HERO}. Exactly two full-body drawings of the same character, both in a straight BACK view: `
        + 'the camera is directly behind the character, so we see only the back of the head (no face, no eye, no nose, no cheek), both shoulders at the same width, '
        + 'and the plain red cape (no emblem on it) hanging down the middle of the back. The character walks straight AWAY from the camera, into the picture - not towards the left and not towards the right. '
        + 'LEFT drawing: the LEFT foot is lifted behind so that the sole of the left boot shows, the right arm swung slightly out. '
        + 'RIGHT drawing: the RIGHT foot is lifted behind so that the sole of the right boot shows, the left arm swung slightly out. The body stays upright and symmetrical in both drawings. '
        + `Same size and same look as the standing drawing in the second reference image. ${ROW('two')}${refs(SHEET_REF, 'the same character standing still in this view')}` };
    }
    return { n: 2, aspect: '3:2', size: '1K', prompt: `${STYLE} Game character sprite sheet of ${HERO}. Exactly two full-body drawings of the same character, both in the same ${v}, `
      + 'walking. LEFT drawing: mid-stride walking pose with the LEFT leg stepping forward and lifted, the right arm swinging forward, cape fluttering. '
      + 'RIGHT drawing: mid-stride walking pose with the RIGHT leg stepping forward and lifted, the left arm swinging forward, cape fluttering. '
      + `Same size and same look as the standing drawing in the second reference image. ${ROW('two')}${refs(SHEET_REF, 'the same character standing still in this view')}` };
  }
  if (kind === 'cheer') {
    return { n: 2, aspect: '1:1', size: '1K', prompt: `${STYLE} Game character sprite of ${HERO}. Front view, jumping for joy with both arms raised high, huge happy open-mouth smile. `
      + `${sprite()}${refs(SHEET_REF, 'the same character standing still')}` };
  }
  if (kind === 'suit') {
    const s = SUITS[b.suit];
    if (!s) return null;
    return { n: 2, aspect: '1:1', size: '1K', prompt: `${STYLE} Game character sprite of ${KID}, now dressed up in a costume instead of the hero suit: ${s[0]}. `
      + `The whole face is clearly visible and unchanged. Front view, facing the camera, standing in a happy relaxed pose. ${sprite(s[1])}${refs(SHEET_REF, 'the same character standing still in the hero suit')}` };
  }
  if (kind === 'suit_turn') { // 옷을 입은 옆모습·뒷모습 (걸어 다니는 지도에서 옆·뒤로 걸을 때)
    const s = SUITS[b.suit];
    if (!s) return null;
    return { n: 2, aspect: '3:2', size: '1K', prompt: `${STYLE} Game character sprite sheet of ${KID}, dressed up in a costume: ${s[0]}. `
      + 'Exactly two full-body drawings of the same character standing still in a relaxed pose. LEFT drawing: side view, the whole character turned to the right and seen in profile, facing right. '
      + 'RIGHT drawing: back view, seen from behind, facing away from the camera, the face not visible. '
      + 'It is exactly the same costume as in the second reference image: same colors, same shapes, same hat or hood and the same hand-held things, just seen from these other angles. '
      + 'Anything worn on the head (hood, hat, helmet, crown) stays on the head exactly as in the front view; a hood is pulled up and covers the hair, also from behind. '
      + `${ROW('two', s[1])}${refs(SHEET_REF, 'the same character wearing this costume, seen from the front')}` };
  }
  // 1화 장면은 핵심 두 장면만 그린다(2026-12-21). 나머지 일곱 장면은 게임이 배경 위에 캐릭터를 세워 보여 준다(story.js 의 bg · actors) — 옛 화면이 주문해도 그리지 않는다.
  const cut = {
    cut_wake1: [1, `Morning in ${ROOM}. ${PJS}, is fast asleep in bed under a blue star blanket, smiling while sleeping. Golden morning sunlight streams through the window. `
      + 'A round red alarm clock on the bedside table is ringing and bouncing with motion lines.', [SHEET_REF]],
    cut_rabbit_happy: [3, `In ${FOREST}. The tiny baby rabbit with cream-white fur (the rabbit in the second reference image), now with a small beige bandage on its hind leg, jumps joyfully into the arms of ${HERO}, `
      + `who laughs with delight. ${PAL} ${palCheer}. Hearts, sparkles and flower petals in the air.`, [SHEET_REF, 'the baby rabbit', 'the animal friend']],
  }[kind];
  if (!cut) return null;
  return { n: cut[0], aspect: '16:9', size: '1K', prompt: CUT + cut[1] + refs(...cut[2]) };
}

const gemini = (env, model, body) => fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
  method: 'POST', headers: { 'x-goog-api-key': env.GEMINI_API_KEY, 'content-type': 'application/json' }, body,
});
/** Gemini 를 못 쓰는 지역(홍콩 등)의 서버로 떨어졌을 때는 미국 서부의 중계소를 거친다 */
const relay = (env, model, body) => env.RELAY.get(env.RELAY.idFromName('wnam'), { locationHint: 'wnam' })
  .fetch(`https://relay/?model=${model}`, { method: 'POST', body });
export class Relay {
  constructor(state, env) { this.env = env; }
  async fetch(req) { return gemini(this.env, new URL(req.url).searchParams.get('model') || PRO, await req.text()); }
}

async function draw(req, env, ctx, user) {
  if (!env.GEMINI_API_KEY) return fail(503, 'off', '그림 그리기가 아직 준비되지 않았어요.');
  if (num(req.headers.get('content-length'), 0) > MAX_REQ) return fail(413, 'big', '사진이 너무 커요.');
  const b = await req.json().catch(() => null);
  if (!b || !HERO_ID.test(b.hero || '')) return fail(400, 'bad', '주문을 읽을 수 없어요.');
  const o = order(String(b.kind || ''), b);
  if (!o) return fail(400, 'kind', '그릴 수 없는 그림이에요.');
  const imgs = Array.isArray(b.images) ? b.images : [];
  if (imgs.length !== o.n || imgs.some((im) => !im || !MIME.includes(im.mime) || typeof im.data !== 'string' || im.data.length < 200 || im.data.length > 1400000)) {
    return fail(400, 'images', '참조 그림이 맞지 않아요.');
  }
  const sheet = b.kind === 'sheet' ? 1 : 0;
  if ((sheet && !photoFree(env)) || (b.kind.startsWith('cut_') && !cutsFree(env))) {
    if (!(await paidUser(env, user))) return fail(402, 'premium', sheet ? '사진으로 우리 아이 캐릭터를 만드는 것은 이용권 회원만 할 수 있어요.' : '이야기 핵심 장면 그림은 이용권 회원에게 그려 드려요.');
  }
  if (sheet && !user.premium) {
    const pass = await paidUser(env, user), max = sheetMax(env, user, pass);
    if (user.sheets >= max) return fail(402, 'premium', pass ? `이용권으로 그릴 수 있는 사진 캐릭터(${max}명)를 모두 그렸어요.` : '사진 캐릭터는 첫 1명까지 무료예요. 이야기 이용권이 있으면 새 사진으로 더 그릴 수 있어요.');
    if (user.sheet_tries >= FREE_SHEET_TRIES * max) return fail(402, 'premium', pass ? '사진 캐릭터를 그려 볼 수 있는 횟수를 모두 썼어요.' : '무료로 그려 볼 수 있는 횟수를 모두 썼어요. 이야기 이용권이 있으면 더 그릴 수 있어요.');
  }
  const L = limits(env, user), d = dayKey(), kUser = `g:${user.id}:${d}`, kAll = `g:all:${d}`;
  const [mine, all] = await count(env, [kUser, kAll]);
  if (user.gen_total >= L.total) return fail(429, 'total', `이 계정으로 그릴 수 있는 그림(${L.total}장)을 모두 썼어요.`);
  if (mine >= L.day) return fail(429, 'day', `오늘 그릴 수 있는 그림(${L.day}장)을 모두 그렸어요. 내일 이어서 그려요.`);
  if (all >= L.all) return fail(429, 'busy', '오늘은 그림 요청이 너무 많아요. 내일 다시 해 주세요.');
  // 먼저 세고 그린다 (한꺼번에 여러 장을 주문해 한도를 넘기지 못하게). 못 그리면 되돌린다.
  await env.DB.batch([
    env.DB.prepare('INSERT INTO counters (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(kUser, Date.now() + 2 * DAY),
    env.DB.prepare('INSERT INTO counters (k, n, exp) VALUES (?1, 1, ?2) ON CONFLICT(k) DO UPDATE SET n = n + 1').bind(kAll, Date.now() + 2 * DAY),
    env.DB.prepare('UPDATE users SET gen_total = gen_total + 1, sheet_tries = sheet_tries + ?2 WHERE id = ?1').bind(user.id, sheet),
  ]);
  const refund = () => env.DB.batch([
    env.DB.prepare('UPDATE counters SET n = n - 1 WHERE k IN (?1, ?2) AND n > 0').bind(kUser, kAll),
    env.DB.prepare('UPDATE users SET gen_total = gen_total - 1, sheet_tries = MAX(0, sheet_tries - ?2) WHERE id = ?1 AND gen_total > 0').bind(user.id, sheet),
  ]);
  const body = JSON.stringify({
    contents: [{ parts: imgs.map((im) => ({ inlineData: { mimeType: im.mime, data: im.data } })).concat({ text: o.prompt }) }],
    generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: o.aspect, imageSize: o.size } },
  });
  let model = modelOf(env, b.kind), r, via = 'direct';
  const ask = async () => {
    let x = env.RELAY_MODE === 'always' ? null : await gemini(env, model, body);
    via = 'direct';
    if (x && !x.ok && x.status !== 429) {
      const text = await x.text();
      if (/location is not supported/i.test(text)) x = null;
      else x = new Response(text, { status: x.status });
    }
    if (!x) { via = 'relay'; x = await relay(env, model, body); }
    return x;
  };
  try {
    r = await ask();
    const top = env.IMAGE_MODEL || PRO;
    if (!r.ok && (r.status === 400 || r.status === 404) && model !== top) { // 싼 모델이 없어졌거나 이 주문을 못 받는다 → 고급 모델로 한 번 더
      console.log('gemini fallback', model, r.status, (await r.text()).slice(0, 200));
      model = top; r = await ask();
    }
  } catch (e) {
    ctx.waitUntil(refund());
    return fail(502, 'net', '그림 그리는 곳과 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.');
  }
  if (!r.ok) {
    ctx.waitUntil(refund());
    const text = (await r.text()).slice(0, 300);
    console.log('gemini', model, r.status, via, text);
    // 선불 충전금이 떨어졌을 때: 다시 해도 안 되니, 게임이 계속 주문하지 않게 'off' 로 알린다
    if (r.status === 402 || /credit|billing|prepa/i.test(text)) return fail(503, 'off', '지금은 그림을 그릴 수 없어요. 나중에 다시 그려요.');
    return r.status === 429 ? fail(429, 'slow', '지금 그림 주문이 밀려 있어요. 잠시 뒤에 다시 그려요.') : fail(502, 'draw', '그림을 그리지 못했어요. 다시 해 주세요.');
  }
  // 그림(큰 JSON)은 뜯어 보지 않고 그대로 흘려보낸다. 배경 지우기·줄이기는 브라우저가 한다.
  return new Response(r.body, { headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-via': via, 'x-model': model } });
}

// 홈페이지 관리자 화면(todayhero.co.kr/admin)이 서버끼리 읽어 가는 집계.
// 비밀 값 ADMIN_TOKEN 을 아는 쪽만 볼 수 있고, 값을 넣지 않았으면 닫혀 있다:  npx wrangler secret put ADMIN_TOKEN
// ── 가입 · 결제 측정 (track_daily, user_src — migrations/0011) ──
// 광고 링크(?c=이름)마다 몇 명이 와서, 가입하고, 사진 캐릭터를 만들고, 결제했는지 센다. 관리자 집계(/api/admin/summary 의 track)에서 본다.
// 방문은 날짜·링크 이름별 개수만 센다(누가 왔는지는 적지 않는다). 가입한 계정에는 어느 링크로 왔는지(이름)만 한 번 적고, 계정을 지우면 같이 지운다.
// 표가 없으면 처음 쓸 때 만든다 (손으로 마이그레이션을 돌리지 않아도 되게. 내용은 migrations/0011_track.sql 과 같다).
const TRACK_EV = ['visit', 'lock', 'store', 'tale', 'taleend'], SRC = /^[a-z0-9_-]{1,32}$/, TRACK_IP_DAY = 100, TRACK_DAYS = 365;
const TRACK_SQL = ['CREATE TABLE IF NOT EXISTS track_daily (day TEXT NOT NULL, src TEXT NOT NULL, ev TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (day, src, ev))',
  'CREATE TABLE IF NOT EXISTS user_src (user_id INTEGER PRIMARY KEY, src TEXT NOT NULL, created INTEGER NOT NULL)'];
// 문을 열기 전에는 대표와 지인만 써 봤다(2027-01-02 01:04 대표 확인). 1월 2일 0시 전에 만든 계정과 방문은 'test' 로 묶어 진짜 손님과 섞이지 않게 한다. 기록은 지우지 않는다.
const TEST_UNTIL = Date.parse('2027-01-02T00:00:00+09:00'), TEST_DAY = '2027-01-02';
const SRC_OF = `CASE WHEN u.created < ${TEST_UNTIL} THEN 'test' ELSE COALESCE(s.src, 'before') END`, VISIT_SRC = `CASE WHEN day < '${TEST_DAY}' THEN 'test' ELSE src END`;
async function withTrack(env, fn) {
  try { return await fn(); } catch (e) {
    if (!noTable(e)) throw e;
    await env.DB.batch(TRACK_SQL.map((q) => env.DB.prepare(q)));
    return fn();
  }
}
/** 게임이 보내는 표시 하나: { ev, src }. ev 'signup' 은 로그인한, 하루 안에 만든 계정에 한 번만 적는다. */
async function track(req, env) {
  const b = await req.json().catch(() => ({}));
  const ev = String(b.ev || ''), src = SRC.test(b.src || '') ? b.src : 'direct', now = Date.now();
  if (ev === 'signup') {
    if (now < Date.parse(env.TRACK_FROM || '2027-01-05T00:00:00+09:00')) return json({ ok: true }); // 가입 경로를 적는다고 알린 개인정보처리방침의 시행일부터 적는다
    const user = await whoami(req, env);
    if (user) await withTrack(env, () => env.DB.prepare('INSERT INTO user_src (user_id, src, created) SELECT id, ?2, created FROM users WHERE id = ?1 AND created > ?3 ON CONFLICT(user_id) DO NOTHING').bind(user.id, src, now - DAY).run());
    return json({ ok: true });
  }
  if (!TRACK_EV.includes(ev)) return fail(400, 'ev', '알 수 없는 표시예요.');
  if (await bump(env, `tr:${req.headers.get('cf-connecting-ip') || 'local'}:${dayKey()}`, 2 * DAY) > TRACK_IP_DAY) return json({ ok: true }); // 한 곳에서 숫자를 부풀리지 못하게
  const who = await whoami(req, env);
  if (who && await env.DB.prepare('SELECT 1 AS y FROM users WHERE id = ?1 AND created < ?2').bind(who.id, TEST_UNTIL).first()) return json({ ok: true }); // 시험 계정으로 들어온 것은 세지 않는다
  await withTrack(env, () => env.DB.prepare('INSERT INTO track_daily (day, src, ev, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT(day, src, ev) DO UPDATE SET n = n + 1').bind(dayKey(), src, ev).run());
  return json({ ok: true });
}
/** 관리자 집계: 링크별 방문 → 가입 → 사진 캐릭터 → 결제(환불 뺀 금액). 표를 만들기 전에 가입한 계정은 'before' 로 센다. */
async function trackSummary(env) {
  try {
    const visits = (await env.DB.prepare(`SELECT ${VISIT_SRC} AS src, ev, SUM(n) AS n FROM track_daily GROUP BY 1, 2`).all()).results;
    const users = (await env.DB.prepare(`SELECT ${SRC_OF} AS src, COUNT(*) AS signups, SUM(u.sheets > 0) AS photos, SUM(COALESCE(p.won, 0) > 0) AS payers, SUM(COALESCE(p.won, 0)) AS won
      FROM users u LEFT JOIN user_src s ON s.user_id = u.id
      LEFT JOIN (SELECT user_id, SUM(won - refund_won) AS won FROM orders WHERE status IN ('paid', 'refunded') GROUP BY user_id) p ON p.user_id = u.id GROUP BY 1`).all()).results;
    const daily = (await env.DB.prepare('SELECT day, ev, SUM(n) AS n FROM track_daily GROUP BY day, ev ORDER BY day DESC LIMIT 180').all()).results;
    const by = {}, at = (src) => (by[src] || (by[src] = { src, visit: 0, signups: 0, photos: 0, lock: 0, store: 0, payers: 0, won: 0 }));
    visits.forEach((r) => { at(r.src)[r.ev] = r.n; });
    users.forEach((r) => Object.assign(at(r.src), { signups: r.signups, photos: r.photos || 0, payers: r.payers || 0, won: r.won || 0 }));
    // 날짜 · 링크별 (관리자 화면에서 기간을 골라 본다). 가입은 가입한 날, 결제는 결제한 날에 넣는다.
    const KST = (c) => `date(${c} / 1000, 'unixepoch', '+9 hours')`, from = dayKey(Date.now() - TRACK_DAYS * DAY), cells = {};
    const cell = (day, src) => (cells[`${day} ${src}`] || (cells[`${day} ${src}`] = { day, src, visit: 0, signups: 0, payers: 0, won: 0 }));
    (await env.DB.prepare(`SELECT day, ${VISIT_SRC} AS src, SUM(n) AS n FROM track_daily WHERE ev = 'visit' AND day >= ?1 GROUP BY 1, 2`).bind(from).all()).results.forEach((r) => { cell(r.day, r.src).visit = r.n; });
    (await env.DB.prepare(`SELECT ${KST('u.created')} AS day, ${SRC_OF} AS src, COUNT(*) AS n FROM users u LEFT JOIN user_src s ON s.user_id = u.id WHERE ${KST('u.created')} >= ?1 GROUP BY 1, 2`).bind(from).all()).results.forEach((r) => { cell(r.day, r.src).signups = r.n; });
    (await env.DB.prepare(`SELECT ${KST('o.paid_at')} AS day, ${SRC_OF} AS src, COUNT(DISTINCT o.user_id) AS n, SUM(o.won - o.refund_won) AS won FROM orders o JOIN users u ON u.id = o.user_id LEFT JOIN user_src s ON s.user_id = o.user_id
      WHERE o.status IN ('paid', 'refunded') AND o.won > o.refund_won AND ${KST('o.paid_at')} >= ?1 GROUP BY 1, 2`).bind(from).all()).results.forEach((r) => { Object.assign(cell(r.day, r.src), { payers: r.n, won: r.won }); });
    return { sources: Object.values(by).sort((a, b) => b.won - a.won || b.signups - a.signups || b.visit - a.visit), daily, days: Object.values(cells) };
  } catch (e) {
    if (noTable(e)) return { sources: [], daily: [], days: [] };
    throw e;
  }
}
async function adminSummary(req, env) {
  const want = env.ADMIN_TOKEN, got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!want || !got || (await sha(got)) !== (await sha(want))) return fail(404, 'none', '없는 주소예요.');
  const tot = await env.DB.prepare('SELECT (SELECT COUNT(*) FROM users) AS users, (SELECT COUNT(*) FROM heroes) AS heroes, (SELECT COUNT(*) FROM users WHERE premium = 1) AS premium, (SELECT COALESCE(SUM(sheets), 0) FROM users) AS sheets').first();
  const { results } = await env.DB.prepare('SELECT u.login, u.label, u.provider, (u.verified_at > 0) AS verified, u.created, u.premium, u.sheets, u.gen_total, (SELECT COUNT(*) FROM heroes h WHERE h.user_id = u.id) AS heroes, (SELECT MAX(h.updated) FROM heroes h WHERE h.user_id = u.id) AS played FROM users u ORDER BY u.created DESC LIMIT 2000').all();
  try { // 충전 별·이용권 (표가 아직 없으면 건너뛴다)
    const paid = {}, pass = {};
    (await env.DB.prepare('SELECT u.login, SUM(l.amount) AS n FROM star_ledger l JOIN users u ON u.id = l.user_id GROUP BY l.user_id').all()).results.forEach((r) => { paid[r.login] = r.n; });
    (await env.DB.prepare('SELECT u.login, p.premium_until AS t FROM user_pay p JOIN users u ON u.id = p.user_id WHERE p.premium_until > ?1').bind(Date.now()).all()).results.forEach((r) => { pass[r.login] = r.t; });
    results.forEach((r) => { r.paid = paid[r.login] || 0; r.pass = pass[r.login] || 0; });
  } catch (e) {
    if (!noTable(e)) throw e;
  }
  let mailReports = [];
  try { // 친구 우편 신고 — 처리 안 한 것 먼저, 최근 100건
    mailReports = (await env.DB.prepare(`SELECT r.id, r.reason, r.body, r.sticker, r.sent_at, r.created, r.handled_at, r.action,
        a.login AS reporter, a.nick AS reporter_nick, b.login AS reported, b.nick AS reported_nick, b.mail_off AS reported_off
      FROM mail_reports r LEFT JOIN users a ON a.id = r.reporter LEFT JOIN users b ON b.id = r.reported
      ORDER BY (r.handled_at IS NULL) DESC, r.created DESC LIMIT 100`).all()).results;
  } catch (e) { if (!noTable(e) && !noColumn(e)) throw e; }
  return json({ ...tot, list: results, mailReports, track: await trackSummary(env) });
}

// ── 접속 기록 (access_log — migrations/0012) ──
// 관리자 화면의 '최근 접속'에 쓴다. 계정 번호 · 때 · 방법(signup 가입 | login 로그인 | open 로그인한 채 게임을 엶)만 적고, IP·기기·아이 정보는 적지 않는다.
// ACCESS_DAYS 가 지나면 지운다(개인정보처리방침의 접속 로그 3개월). 계정을 지우면 같이 지운다. 표가 없으면 처음 쓸 때 만든다.
const ACCESS_DAYS = 90, ACCESS_GAP = 1800000; // open 은 30분 안에 다른 접속이나 놀이가 있었으면 새로 적지 않는다
const ACCESS_SQL = ['CREATE TABLE IF NOT EXISTS access_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, at INTEGER NOT NULL, how TEXT NOT NULL)',
  'CREATE INDEX IF NOT EXISTS access_log_user ON access_log (user_id, at)', 'CREATE INDEX IF NOT EXISTS access_log_at ON access_log (at)'];
async function withAccess(env, fn) {
  try { return await fn(); } catch (e) {
    if (!/no such table: access_log/i.test(String(e && e.message || e))) throw e;
    await env.DB.batch(ACCESS_SQL.map((q) => env.DB.prepare(q)));
    return fn();
  }
}
/** 접속 하나를 적는다. 기록을 못 남겨도 로그인과 놀이는 막지 않는다. */
async function logAccess(env, userId, how) {
  const now = Date.now();
  try {
    await withAccess(env, () => (how === 'open'
      ? env.DB.prepare(`INSERT INTO access_log (user_id, at, how) SELECT ?1, ?2, 'open'
          WHERE NOT EXISTS (SELECT 1 FROM access_log WHERE user_id = ?1 AND at > ?3)
            AND NOT EXISTS (SELECT 1 FROM user_time WHERE user_id = ?1 AND updated > ?3)`).bind(userId, now, now - ACCESS_GAP)
      : env.DB.prepare('INSERT INTO access_log (user_id, at, how) VALUES (?1, ?2, ?3)').bind(userId, now, how || 'login')).run());
  } catch (e) { console.log('access log', String(e && e.message || e)); }
}
async function purgeAccess(env) {
  await withAccess(env, () => env.DB.prepare('DELETE FROM access_log WHERE at < ?1').bind(Date.now() - ACCESS_DAYS * DAY).run());
}
/** 관리자 화면 '히어로 탐험대' 탭이 읽는 자료: 회원별 마지막 접속 · 로그인 · 놀이 시간 · 결제 합계, 접속 기록, 앱 결제.
    아이 이름 · 사진 · 보호자 이메일은 내보내지 않는다. */
async function adminMembers(req, env) {
  const want = env.ADMIN_TOKEN, got = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!want || !got || (await sha(got)) !== (await sha(want))) return fail(404, 'none', '없는 주소예요.');
  const now = Date.now(), today = dayKey(now);
  const rows = async (q, ...v) => { // 아직 없는 표는 빈 목록으로
    try { return (await env.DB.prepare(q).bind(...v).all()).results; } catch (e) { if (!noTable(e) && !noColumn(e)) throw e; return []; }
  };
  const by = {};
  const list = (await rows(`SELECT u.id, u.login, u.label, u.provider, u.created, u.premium, u.sheets,
      (SELECT COUNT(*) FROM heroes h WHERE h.user_id = u.id) AS heroes, (SELECT MAX(h.updated) FROM heroes h WHERE h.user_id = u.id) AS played
    FROM users u ORDER BY u.created DESC LIMIT 5000`)).map((u) => (by[u.id] = { ...u, played: u.played || 0, seen: u.played || 0, login_at: 0, today_sec: 0, stars: 0, pass: 0, won: 0, pays: 0, src: null }));
  const put = (rs, fn) => rs.forEach((r) => { const u = by[r.user_id]; if (u) fn(u, r); });
  const saw = (u, t) => { if (t > u.seen) u.seen = t; };
  put(await rows('SELECT user_id, MAX(created) AS t FROM sessions GROUP BY user_id'), (u, r) => { u.login_at = r.t; saw(u, r.t); });
  put(await rows('SELECT user_id, day, used_sec, updated FROM user_time'), (u, r) => { saw(u, r.updated); if (r.day === today) u.today_sec = r.used_sec; });
  put(await rows("SELECT user_id, MAX(at) AS t, MAX(CASE WHEN how <> 'open' THEN at END) AS l FROM access_log GROUP BY user_id"), (u, r) => { saw(u, r.t); if ((r.l || 0) > u.login_at) u.login_at = r.l; });
  put(await rows('SELECT user_id, SUM(amount) AS n FROM star_ledger GROUP BY user_id'), (u, r) => { u.stars = r.n; });
  put(await rows('SELECT user_id, premium_until AS t FROM user_pay WHERE premium_until > ?1', now), (u, r) => { u.pass = r.t; });
  put(await rows("SELECT user_id, SUM(won - refund_won) AS won, COUNT(*) AS n FROM orders WHERE status IN ('paid', 'refunded') GROUP BY user_id"), (u, r) => { u.won = r.won; u.pays = r.n; });
  put(await rows('SELECT user_id, src FROM user_src'), (u, r) => { u.src = r.src; });
  list.forEach((u) => { if (u.created < TEST_UNTIL) u.src = 'test'; });
  const access = await rows('SELECT u.login, u.label, a.at, a.how FROM access_log a JOIN users u ON u.id = a.user_id ORDER BY a.at DESC LIMIT 500');
  const days = await rows("SELECT date(at / 1000, 'unixepoch', '+9 hours') AS day, COUNT(DISTINCT user_id) AS n FROM access_log GROUP BY 1 ORDER BY 1 DESC LIMIT 90");
  const first = (await rows('SELECT MIN(at) AS t FROM access_log'))[0];
  const store = await rows("SELECT o.id, o.channel, o.product, o.won, o.status, o.paid_at, o.refund_won, o.refunded_at, u.login, u.label FROM orders o LEFT JOIN users u ON u.id = o.user_id WHERE o.channel <> 'web' AND o.status IN ('paid', 'refunded') ORDER BY o.paid_at DESC LIMIT 200");
  return json({ now, list: list.map(({ id, ...u }) => u), access, days, since: (first && first.t) || 0, store });
}

// ── 보호자에게 보내는 기록 ──
// 게임이 아이의 모험·공부·마을 기록을 글(HTML)로 모아 올리면(PUT /api/report/:hero) 링크를 준다(/report/<token>, 아는 사람만 본다).
// 올라온 글은 허용한 태그·class 만 남기고 모두 버린다. 이메일은 홈페이지 서버(Resend)가 보내고(ADMIN_TOKEN 으로 서버끼리),
// ── 계정 삭제 ──
// 게임 안 계정 화면과 보호자 페이지(/parent)에서 부른다. 아이디 계정은 비밀번호를, 간편가입 계정은 방금(15분 안) 로그인했는지를 본다.
// 확인 글자("삭제")도 받아 실수로 누르는 것을 막는다.
// 지우는 것: 계정·세션·캐릭터 저장·그림·보호자 기록·이용 시간·관리번호. 남기는 것: 결제 주문(orders)과 충전 별 장부(star_ledger) —
// 전자상거래법상 거래 기록(5년)이며 이름·연락처는 없고 계정 번호만 있다.
const DELETE_WORD = '삭제';
async function deleteAccount(req, env, user) {
  const b = await req.json().catch(() => ({}));
  if (String(b.confirm || '').trim() !== DELETE_WORD) return fail(400, 'confirm', `확인 칸에 "${DELETE_WORD}"라고 적어 주세요.`);
  if (user.nopw) {
    if (Date.now() - user.created > 900000) return fail(403, 'relogin', '보안을 위해 로그아웃한 뒤 다시 로그인하고 15분 안에 지워 주세요.');
  } else {
    if (!HASH.test(b.hash || '')) return fail(403, 'wrong', '계정 비밀번호가 맞지 않아요.');
    const k = `pw:${user.id}:${Math.floor(Date.now() / 900000)}`;
    if ((await count(env, [k]))[0] >= 10) return fail(429, 'many', '여러 번 틀렸어요. 15분 뒤에 다시 해 주세요.');
    const row = await env.DB.prepare('SELECT salt, hash FROM users WHERE id = ?1').bind(user.id).first();
    if (!row || row.hash !== await sha(`${row.salt}:${b.hash}`)) {
      await bump(env, k, 3600000);
      return fail(403, 'wrong', '계정 비밀번호가 맞지 않아요.');
    }
  }
  const tables = ['heroes', 'art', 'reports', 'user_time', 'user_pay', 'user_src', 'gift_user', 'access_log', 'social_state', 'sessions'];
  for (const t of tables) {
    try { await env.DB.prepare(`DELETE FROM ${t} WHERE user_id = ?1`).bind(user.id).run(); } catch (e) { if (!noTable(e)) throw e; }
  }
  try { // 친구 사이와 친구 우편(보낸 것·받은 것). 결제 별 우편은 주문 기록이라 남긴다(이름·글 없음)
    await env.DB.batch([env.DB.prepare('DELETE FROM friends WHERE user_id = ?1 OR friend_id = ?1').bind(user.id),
      env.DB.prepare("DELETE FROM mail WHERE kind = 'msg' AND (to_user = ?1 OR from_user = ?1)").bind(user.id)]);
  } catch (e) { if (!noTable(e)) throw e; }
  await env.DB.prepare('DELETE FROM users WHERE id = ?1').bind(user.id).run();
  console.log('account deleted', user.id);
  return json({ ok: true }, 200, { 'set-cookie': setCookie('', 0) });
}

// ── 메일 수신 거부 ──
// 보호자 기록 메일마다 이 계정만의 링크를 넣는다: /api/mail/unsub?u=<계정 번호>&s=<서명>. 서명은 서버 비밀 값으로 만들어 남이 못 만든다.
// GET 은 확인 단추가 있는 쪽을 보여 주고(메일 검사기가 링크를 미리 열어도 끊기지 않게), POST 는 바로 끊는다 —
// 메일 앱의 "수신 거부" 단추가 보내는 원클릭 요청(RFC 8058, List-Unsubscribe=One-Click)도 POST 다.
async function unsubSig(env, userId) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(String(env.ADMIN_TOKEN || '')), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`unsub:${userId}`))).slice(0, 32);
}
async function unsubUrl(env, origin, userId) {
  return env.ADMIN_TOKEN ? `${origin}/api/mail/unsub?u=${userId}&s=${await unsubSig(env, userId)}` : '';
}
async function mailUnsub(req, env, url) {
  const nonce = rand(12), id = num(url.searchParams.get('u'), 0), s = url.searchParams.get('s') || '';
  const ok = id > 0 && env.ADMIN_TOKEN && /^[0-9a-f]{32}$/.test(s) && s === await unsubSig(env, id);
  const shell = (title, msg) => page(title, `<div class="sheet"><h1>${title}</h1><p>${msg}</p><p class="foot">히어로 탐험대 · 보호자 기록 메일. 다시 받으려면 <a href="/parent">보호자 페이지</a>에서 매주 받기를 켜 주세요.</p></div>`, '', nonce);
  if (!ok) return shell('링크가 맞지 않아요', '메일에 있던 링크를 그대로 열어 주세요. 보호자 페이지에서 매주 받기를 끌 수도 있어요.');
  if (req.method === 'GET') {
    const action = `/api/mail/unsub?u=${id}&amp;s=${s}`;
    return new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>메일 수신 거부</title><style nonce="${nonce}">${PAGE_CSS}</style></head><body><div class="wrap"><div class="sheet"><h1>보호자 기록 메일 그만 받기</h1><p>아래 단추를 누르면 매주 보내던 기록 메일을 더 보내지 않아요.</p><form method="post" action="${action}"><input type="hidden" name="List-Unsubscribe" value="One-Click"><div class="btns"><button class="btn" type="submit">수신 거부</button></div></form><p class="foot">다시 받으려면 <a href="/parent">보호자 페이지</a>에서 매주 받기를 켜 주세요.</p></div></div></body></html>`,
      { headers: Object.assign(pageHeaders(nonce), { 'content-security-policy': `default-src 'none'; style-src 'nonce-${nonce}'; form-action 'self'; base-uri 'none'` }) });
  }
  try { await env.DB.prepare('UPDATE users SET weekly = 0 WHERE id = ?1').bind(id).run(); } catch (e) { if (!/no such column/i.test(String(e))) throw e; }
  console.log('mail unsub', id);
  return shell('수신 거부했어요', '이제 매주 보내던 보호자 기록 메일을 보내지 않아요.');
}

// 보호자 이메일·매주 받기는 계정(users.parent_email, weekly)에 적는다. 매주 월요일 아침(한국 09시)에 scheduled() 가 보낸다.
// 보호자 페이지(/parent)는 로그인한 계정의 모든 캐릭터 기록 링크와 설정을 보여 준다.
const MAX_REPORT = 200 * 1024, MAIL_DAY = 6, EMAIL = /^[^\s@<>"']{1,64}@[^\s@<>"']{1,120}\.[a-zA-Z]{2,}$/;
const TAGS = new Set(['h1', 'h2', 'h3', 'h4', 'p', 'section', 'div', 'dl', 'dt', 'dd', 'small', 'b', 'strong', 'em', 'i', 'u', 'ul', 'ol', 'li', 'span', 'br', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'figure', 'figcaption', 'hr']);
const escHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** 허용한 태그와 class 만 남긴다. 속성·스크립트·스타일·링크·그림은 모두 버린다 */
function sanitize(html) {
  let out = '', i = 0, open = [];
  const text = (t) => t.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    if (lt < 0) { out += text(html.slice(i)); break; }
    out += text(html.slice(i, lt));
    const gt = html.indexOf('>', lt);
    if (gt < 0) { out += text(html.slice(lt)); break; }
    const tag = html.slice(lt + 1, gt), m = /^(\/?)([a-zA-Z][a-zA-Z0-9]*)/.exec(tag);
    i = gt + 1;
    if (!m) continue;
    const name = m[2].toLowerCase();
    if ((name === 'script' || name === 'style') && !m[1]) { const end = html.toLowerCase().indexOf(`</${name}`, i); i = end < 0 ? html.length : html.indexOf('>', end) + 1 || html.length; continue; } // 안의 글까지 버린다
    if (!TAGS.has(name)) continue;
    if (m[1]) { if (open.lastIndexOf(name) >= 0) { open.splice(open.lastIndexOf(name)); out += `</${name}>`; } continue; }
    const cls = /\sclass\s*=\s*["']([a-zA-Z0-9 _-]{1,120})["']/.exec(tag);
    out += `<${name}${cls ? ` class="${cls[1]}"` : ''}>`;
    if (name !== 'br' && name !== 'hr') open.push(name);
  }
  while (open.length) out += `</${open.pop()}>`;
  return out;
}
const plainText = (html) => html.replace(/<(dt|th)>/g, '\n').replace(/<(dd|td)>/g, ' ').replace(/<\/(h1|h2|h3|h4|p|div|li|tr|section|dl)>/g, '\n').replace(/<[^>]*>/g, '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();
const reportUrl = (url, token) => `${url.origin}/report/${token}`;
async function parentOf(env, userId) {
  try { return (await env.DB.prepare('SELECT parent_email AS email, weekly FROM users WHERE id = ?1').bind(userId).first()) || {}; } catch (e) { if (noTable(e) || /no such column/i.test(String(e))) return {}; throw e; }
}
async function putReport(req, env, user, hero, url) {
  if (num(req.headers.get('content-length'), 0) > MAX_REPORT + 4096) return fail(413, 'big', '기록이 너무 커요.');
  const b = await req.json().catch(() => null);
  if (!b || typeof b.html !== 'string') return fail(400, 'bad', '기록을 읽을 수 없어요.');
  const has = await env.DB.prepare('SELECT 1 AS ok FROM heroes WHERE user_id = ?1 AND id = ?2').bind(user.id, hero).first();
  if (!has) return fail(404, 'none', '없는 캐릭터예요.');
  const html = sanitize(b.html.slice(0, MAX_REPORT)), name = String(b.name || '').slice(0, 30), t = Date.now();
  let row;
  try {
    row = await env.DB.prepare('INSERT INTO reports (user_id, hero, token, name, html, updated) VALUES (?1, ?2, ?3, ?4, ?5, ?6) ON CONFLICT(user_id, hero) DO UPDATE SET name = ?4, html = ?5, updated = ?6 RETURNING token')
      .bind(user.id, hero, rand(16), name, html, t).first();
  } catch (e) { if (noTable(e)) return fail(503, 'off', '기록 보내기가 아직 준비되지 않았어요.'); throw e; }
  const p = await parentOf(env, user.id);
  return json({ ok: true, url: reportUrl(url, row.token), email: p.email || '', weekly: !!p.weekly, updated: t });
}
async function reportInfo(env, user, hero, url) {
  let row;
  try { row = await env.DB.prepare('SELECT token, updated FROM reports WHERE user_id = ?1 AND hero = ?2').bind(user.id, hero).first(); } catch (e) { if (noTable(e)) return fail(503, 'off', '기록 보내기가 아직 준비되지 않았어요.'); throw e; }
  const p = await parentOf(env, user.id);
  return json({ url: row ? reportUrl(url, row.token) : '', updated: row ? row.updated : 0, email: p.email || '', weekly: !!p.weekly });
}
/** 보호자 이메일·매주 받기 설정. 이메일을 비우면 매주 받기도 꺼진다 */
async function reportSettings(req, env, user) {
  const b = await req.json().catch(() => null);
  if (!b) return fail(400, 'bad', '읽을 수 없어요.');
  const email = String(b.email || '').trim().toLowerCase();
  if (email && !EMAIL.test(email)) return fail(400, 'email', '이메일 주소가 맞지 않아요.');
  const weekly = email && b.weekly ? 1 : 0;
  try { await env.DB.prepare('UPDATE users SET parent_email = ?2, weekly = ?3 WHERE id = ?1').bind(user.id, email || null, weekly).run(); } catch (e) { if (/no such column/i.test(String(e))) return fail(503, 'off', '기록 보내기가 아직 준비되지 않았어요.'); throw e; }
  return json({ ok: true, email, weekly: !!weekly });
}
/** 홈페이지 서버에 이메일을 부탁한다. 보낸 결과만 돌려준다 */
async function sendReportMail(env, to, row, link, weekly, unsub) {
  if (!env.ADMIN_TOKEN || !backend(env)) return { sent: false, message: '이메일 보내기가 아직 준비되지 않았어요.' };
  const name = row.name || '아이', when = new Date(row.updated + 9 * 3600000), day = `${when.getUTCFullYear()}.${String(when.getUTCMonth() + 1).padStart(2, '0')}.${String(when.getUTCDate()).padStart(2, '0')}`;
  const html = `<!doctype html><html lang="ko"><body style="margin:0;background:#f6f1e7;font-family:'Apple SD Gothic Neo','Malgun Gothic',sans-serif;color:#2d3142">
<div style="max-width:640px;margin:0 auto;padding:20px 14px">
<div style="background:#fffdf8;border-radius:18px;padding:18px 20px;border:1px solid #ece4d2">
<p style="margin:0 0 6px;font-size:13px;color:#7a7f93">히어로 탐험대 · 보호자 기록 ${weekly ? '(매주 월요일 아침에 보내 드려요)' : ''}</p>
<style>.vp-facts{display:block;margin:0}.vp-facts div{display:inline-block;vertical-align:top;width:30%;min-width:150px;margin:0 6px 6px 0;padding:8px 10px;border-radius:12px;background:#f5efe0}.vp-facts dt{font-size:12px;color:#7a7f93}.vp-facts dd{margin:2px 0 0;font-size:17px;font-weight:700}.vp-facts small{display:block;font-size:12px;color:#7a7f93}
h1{font-size:21px;margin:4px 0 6px}h3{font-size:16px;margin:16px 0 8px;padding-top:10px;border-top:1px solid #ece4d2}h3 em{font-style:normal;font-weight:400;font-size:13px;color:#7a7f93}.vp-when{color:#7a7f93;font-size:13px;margin:0 0 10px}.vp-note{font-size:13px;line-height:1.5;color:#7a7f93;margin:6px 0 0}
.vp-table{width:100%;border-collapse:collapse;font-size:14px}.vp-table th,.vp-table td{padding:5px 6px;text-align:right;border-bottom:1px solid #ece4d2}.vp-table th:first-child{text-align:left}.vp-table thead th{font-size:12px;font-weight:400;color:#7a7f93}
.vp-talk,.vl-talk{margin:0;padding-left:20px;font-size:15px;line-height:1.7}.vp-chips{margin:0}.vp-chip{display:inline-block;padding:4px 10px;border-radius:99px;border:1px solid #d5cdb9;font-size:13px;margin:0 4px 4px 0}</style>
${row.html}
<p style="margin:18px 0 0;padding-top:12px;border-top:1px solid #ece4d2;font-size:14px"><a href="${link}" style="color:#1f7a55">기록 페이지에서 보기</a> · <a href="${new URL(link).origin}/parent" style="color:#1f7a55">보호자 페이지</a></p>
<p style="font-size:12px;color:#7a7f93;line-height:1.5">이 메일은 게임의 보호자 화면에서 보내기를 눌렀거나 매주 받기를 켜 두어 보냈어요. ${unsub ? `매주 받기를 그만하려면 <a href="${unsub}" style="color:#7a7f93">수신 거부</a>를 누르세요. ` : '그만 받으려면 보호자 페이지에서 매주 받기를 끄거나 이메일을 지워 주세요. '}이 기록은 놀이 기록이며 학습 능력을 판정한 점수가 아니에요.</p>
</div></div></body></html>`;
  const text = `${name}의 모험 기록 (${day})\n\n${plainText(row.html)}\n\n기록 페이지: ${link}${unsub ? `\n수신 거부: ${unsub}` : ''}`;
  const r = await fetch(`${backend(env)}/api/game/report-mail`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${env.ADMIN_TOKEN}` },
    body: JSON.stringify({ to, subject: `[히어로 탐험대] ${name}의 모험 기록 ${day}`, html, text, unsubscribe: unsub || undefined }),
  }).catch(() => null);
  if (!r) return { sent: false, message: '이메일 서버와 연결이 안 돼요. 잠시 뒤에 다시 해 주세요.' };
  const d = await r.json().catch(() => ({}));
  return r.ok && d.sent ? { sent: true } : { sent: false, message: d.message || '이메일을 보내지 못했어요. 링크를 복사해 보내 주세요.' };
}
async function reportMail(req, env, user, url) {
  const b = await req.json().catch(() => null);
  if (!b || !HERO_ID.test(b.hero || '')) return fail(400, 'bad', '읽을 수 없어요.');
  const email = String(b.email || '').trim().toLowerCase();
  if (!EMAIL.test(email)) return fail(400, 'email', '보호자 이메일을 적어 주세요.');
  let row;
  try { row = await env.DB.prepare('SELECT token, name, html, updated FROM reports WHERE user_id = ?1 AND hero = ?2').bind(user.id, b.hero).first(); } catch (e) { if (noTable(e)) return fail(503, 'off', '기록 보내기가 아직 준비되지 않았어요.'); throw e; }
  if (!row) return fail(404, 'none', '먼저 기록을 올려 주세요.');
  if ((await bump(env, `rm:${user.id}:${dayKey()}`, 2 * DAY)) > MAIL_DAY) return json({ sent: false, message: `이메일은 하루에 ${MAIL_DAY}번까지 보낼 수 있어요. 링크를 복사해 보내 주세요.` });
  await env.DB.prepare('UPDATE users SET parent_email = ?2, weekly = ?3 WHERE id = ?1').bind(user.id, email, b.weekly ? 1 : 0).run();
  return json(await sendReportMail(env, email, row, reportUrl(url, row.token), !!b.weekly, await unsubUrl(env, url.origin, user.id)));
}
/** 매주 월요일 아침: 매주 받기를 켠 계정의, 최근 2주 안에 올라온 기록을 보낸다 */
async function weeklyMail(env) {
  if (!env.ADMIN_TOKEN || !backend(env)) return;
  const origin = env.GAME_ORIGIN || 'https://game.todayhero.co.kr';
  const { results } = await env.DB.prepare('SELECT r.token, r.name, r.html, r.updated, u.id AS uid, u.parent_email AS email FROM reports r JOIN users u ON u.id = r.user_id WHERE u.weekly = 1 AND u.parent_email IS NOT NULL AND r.updated > ?1 ORDER BY r.updated DESC LIMIT 300')
    .bind(Date.now() - 14 * DAY).all();
  let n = 0;
  for (const r of results) {
    if (!EMAIL.test(r.email || '')) continue;
    const out = await sendReportMail(env, r.email, r, `${origin}/report/${r.token}`, true, await unsubUrl(env, origin, r.uid));
    if (out.sent) n++; else console.log('weekly mail fail', out.message);
  }
  console.log('weekly mail', results.length, n);
}
// ── 기록 페이지(/report/<token>) · 보호자 페이지(/parent) ──
const PAGE_CSS = `*{box-sizing:border-box}body{margin:0;background:#f6f1e7;font-family:'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif;color:#2d3142;-webkit-text-size-adjust:100%}
.wrap{max-width:720px;margin:0 auto;padding:16px 12px 40px}.sheet{background:#fffdf8;border-radius:22px;padding:16px 20px 20px;box-shadow:0 6px 24px rgba(60,40,10,.08);border:1px solid #ece4d2}
.top{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;font-size:13px;color:#7a7f93}.top a{color:#1f7a55;text-decoration:none;font-weight:700}
h1{font-size:22px;margin:4px 0 4px}h2{font-size:20px;margin:4px 0 10px}section{padding:10px 0;border-top:1px solid #ece4d2}h3{margin:0 0 8px;font-size:16px}h3 em{font-style:normal;font-weight:400;font-size:13px;color:#7a7f93}
.vp-when{color:#7a7f93;font-size:13px;margin:0 0 10px}.vp-note{margin:6px 0 0;font-size:13px;line-height:1.5;color:#7a7f93}
.vp-facts{margin:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.vp-facts div{padding:8px 10px;border-radius:12px;background:#f5efe0}.vp-facts dt{font-size:12px;color:#7a7f93}.vp-facts dd{margin:2px 0 0;font-size:17px;font-weight:700}.vp-facts small{display:block;font-size:12px;color:#7a7f93;margin-top:2px}
.vp-table{width:100%;border-collapse:collapse;font-size:14px;font-variant-numeric:tabular-nums}.vp-table th,.vp-table td{padding:5px 6px;text-align:right;border-bottom:1px solid #ece4d2}.vp-table th:first-child{text-align:left}.vp-table thead th{font-size:12px;font-weight:400;color:#7a7f93}.vp-table tr.on th{color:#1f7a55}
.vp-talk,.vl-talk{margin:0;padding-left:20px;font-size:15px;line-height:1.7}.vp-chips{display:flex;flex-wrap:wrap;gap:6px}.vp-chip{min-height:32px;padding:4px 12px;border-radius:99px;border:2px solid #d5cdb9;background:#fff;font-size:14px}.vp-chip.on{border-color:#2f9e77;background:#2f9e77;color:#fff}
.vp-works{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}.vp-list{margin:0;padding-left:18px;line-height:1.6}
.btns{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 4px}.btn{appearance:none;border:0;border-radius:14px;padding:12px 16px;font:inherit;font-size:15px;font-weight:700;cursor:pointer;background:#2f9e77;color:#fff;text-decoration:none;display:inline-block}.btn.ghost{background:#fff;color:#2d3142;border:2px solid #d5cdb9}.btn.small{padding:8px 12px;font-size:14px}
.msg{font-size:14px;color:#1f7a55;min-height:1.4em;margin:4px 0 0}.msg.bad{color:#b23b3b}
.form label{display:block;font-size:14px;color:#7a7f93;margin:10px 0 4px}.form input[type=password],.form input[type=text],.form input[type=email]{width:100%;max-width:360px;padding:11px 12px;border-radius:12px;border:2px solid #d5cdb9;font:inherit;font-size:16px}.form .chk{display:flex;align-items:center;gap:8px;font-size:15px;color:#2d3142;margin-top:10px}.form .chk input{width:20px;height:20px}
.hero{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding:12px 14px;border-radius:14px;background:#f5efe0;margin-bottom:8px}.hero b{font-size:17px}.hero small{display:block;color:#7a7f93;font-size:13px}
.foot{margin-top:14px;font-size:12px;color:#7a7f93;line-height:1.5}
@media (max-width:560px){.vp-facts{grid-template-columns:repeat(2,minmax(0,1fr))}.sheet{padding:14px 14px 18px}}`;
const pageHeaders = (nonce) => ({
  'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'no-referrer', 'x-frame-options': 'DENY',
  'content-security-policy': `default-src 'none'; style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'`,
});
const page = (title, body, script, nonce) => new Response(`<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${escHtml(title)}</title><style nonce="${nonce}">${PAGE_CSS}</style></head><body><div class="wrap">${body}</div>${script ? `<script nonce="${nonce}">${script}</script>` : ''}</body></html>`, { headers: pageHeaders(nonce) });
async function reportPage(env, token, url) {
  const nonce = rand(12);
  if (!/^[0-9a-f]{32}$/.test(token)) return page('기록을 찾을 수 없어요', '<div class="sheet"><h1>기록을 찾을 수 없어요</h1><p>링크가 맞는지 확인해 주세요. 게임의 보호자 화면에서 "보호자에게 내역 보내기"로 다시 받을 수 있어요.</p></div>', '', nonce);
  let row = null;
  try { row = await env.DB.prepare('SELECT name, html, updated FROM reports WHERE token = ?1').bind(token).first(); } catch (e) { if (!noTable(e)) throw e; }
  if (!row) return page('기록을 찾을 수 없어요', '<div class="sheet"><h1>기록을 찾을 수 없어요</h1><p>링크가 맞는지 확인해 주세요. 캐릭터를 지웠으면 기록도 함께 지워져요.</p></div>', '', nonce);
  const when = new Date(row.updated + 9 * 3600000), day = `${when.getUTCFullYear()}.${String(when.getUTCMonth() + 1).padStart(2, '0')}.${String(when.getUTCDate()).padStart(2, '0')} ${String(when.getUTCHours()).padStart(2, '0')}:${String(when.getUTCMinutes()).padStart(2, '0')}`;
  const body = `<div class="sheet"><div class="top"><span>히어로 탐험대 · 보호자 기록 · ${day} 올림</span><a href="/parent">보호자 페이지</a></div>
${row.html}
<div class="btns"><button class="btn small" id="share">💬 카톡·문자로 공유</button><button class="btn ghost small" id="copy">🔗 링크 복사</button><a class="btn ghost small" href="/">게임으로</a></div><p class="msg" id="msg"></p>
<p class="foot">이 기록은 놀이 기록이며 학습 능력을 판정한 점수가 아니에요. 링크를 아는 사람만 볼 수 있어요. 아이가 게임의 보호자 화면에서 다시 보내면 이 링크의 내용이 새 기록으로 바뀌어요.</p></div>`;
  const script = `const msg=(t,b)=>{const m=document.getElementById('msg');m.textContent=t;m.className='msg'+(b?' bad':'')};const url=location.href,title=document.title;
document.getElementById('copy').onclick=async()=>{try{await navigator.clipboard.writeText(url);msg('링크를 복사했어요.')}catch(e){msg('복사하지 못했어요. 주소창의 주소를 복사해 주세요.',1)}};
document.getElementById('share').onclick=async()=>{if(navigator.share){try{await navigator.share({title,text:title+' 링크예요.',url});return}catch(e){if(e&&e.name==='AbortError')return}}try{await navigator.clipboard.writeText(url);msg('링크를 복사했어요. 카카오톡에 붙여 넣어 보내요.')}catch(e){msg('이 기기에서는 공유 창을 열 수 없어요.',1)}};`;
  return page(`${row.name || '아이'}의 모험 기록`, body, script, nonce);
}
async function parentPage(req, env) {
  const nonce = rand(12), user = await whoami(req, env);
  if (!user) return page('보호자 페이지', '<div class="sheet"><h1>보호자 페이지</h1><p>아이의 모험·공부·마을 기록을 보려면 게임에서 쓰는 계정으로 로그인해 주세요. 게임을 열어 보호자 화면 → 계정에서 로그인하면 이 페이지가 열려요.</p><div class="btns"><a class="btn" href="/">게임 열기</a></div><p class="foot">기록은 게임의 보호자 화면에서 "보호자에게 내역 보내기"를 누를 때 올라와요.</p></div>', '', nonce);
  let rows = [];
  try { rows = (await env.DB.prepare('SELECT hero, token, name, updated FROM reports WHERE user_id = ?1 ORDER BY updated DESC').bind(user.id).all()).results; } catch (e) { if (!noTable(e)) throw e; }
  const heroes = (await env.DB.prepare('SELECT id, data, updated FROM heroes WHERE user_id = ?1 ORDER BY updated DESC').bind(user.id).all()).results;
  const p = await parentOf(env, user.id);
  const fmt = (t) => { const d = new Date(t + 9 * 3600000); return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, '0')}.${String(d.getUTCDate()).padStart(2, '0')}`; };
  const nameOf = (h) => { try { const d = JSON.parse(h.data); return (d.hero && d.hero.name) || d.name || ''; } catch (e) { return ''; } };
  const list = heroes.map((h) => {
    const r = rows.find((x) => x.hero === h.id), name = (r && r.name) || nameOf(h) || '이름 없는 친구';
    return `<div class="hero"><div><b>${escHtml(name)}</b><small>마지막 놀이 ${fmt(h.updated)}${r ? ` · 기록 올림 ${fmt(r.updated)}` : ' · 아직 올린 기록이 없어요'}</small></div><div class="btns" style="margin:0">${r ? `<a class="btn small" href="/report/${r.token}">👀 기록 보기</a><button class="btn ghost small" data-mail="${h.id}">📧 이메일로 보내기</button>` : '<span class="vp-note">게임의 보호자 화면에서 "내역 보내기"를 누르면 올라와요</span>'}</div></div>`;
  }).join('') || '<p class="vp-note">아직 캐릭터가 없어요.</p>';
  const body = `<div class="sheet"><div class="top"><span>히어로 탐험대 · 보호자 페이지 · ${escHtml(user.label || maskId(user.login))}</span><a href="/">게임으로</a></div>
<h1>보호자 페이지</h1><p class="vp-note">아이가 무엇을 배우고 어떻게 놀았는지 캐릭터마다 봅니다. 기록은 게임의 보호자 화면에서 "보호자에게 내역 보내기"를 누를 때 지금 상태로 올라와요.</p>
<section><h3>캐릭터 기록</h3>${list}</section>
<section><h3>이메일 설정</h3><div class="form"><label for="email">보호자 이메일</label><input id="email" type="email" value="${escHtml(p.email || '')}" placeholder="name@example.com" autocomplete="email"><label class="chk"><input id="weekly" type="checkbox"${p.weekly ? ' checked' : ''}> 매주 월요일 아침에 최근 기록을 이메일로 받기</label>
<div class="btns"><button class="btn" id="save">저장</button></div><p class="msg" id="msg"></p></div>
<p class="vp-note">카카오톡으로 보내려면 기록 보기 페이지의 "카톡·문자로 공유"를 누르거나 링크를 복사해 붙여 넣어요. 매주 받기는 최근 2주 안에 올라온 기록만 보내요.</p></section>
<section id="delete"><h3>계정 삭제</h3><p class="vp-note">계정과 캐릭터·놀이 저장·그림·보호자 기록·남은 충전 별과 이용권이 바로 지워지고 되살릴 수 없어요. 결제 주문 기록(주문번호·상품·금액·결제일)만 법에 따라 5년 보관한 뒤 지워요. 남은 충전 별을 환불받으려면 지우기 전에 고객센터(02-6925-0517)로 알려 주세요.</p>
<div class="form">${user.nopw ? '<p class="vp-note">간편 로그인 계정은 보안을 위해 로그아웃했다가 다시 로그인하고 15분 안에 지울 수 있어요.</p>' : '<label for="delpw">계정 비밀번호</label><input id="delpw" type="password" autocomplete="current-password">'}<label for="delword">확인을 위해 <b>삭제</b>라고 적어 주세요</label><input id="delword" type="text" autocomplete="off" placeholder="삭제">
<div class="btns"><button class="btn ghost" id="delgo">계정 삭제</button></div><p class="msg" id="delmsg"></p></div>
<p class="foot">자세한 내용: <a href="https://todayhero.co.kr/account-delete">계정 삭제 안내</a> · <a href="https://todayhero.co.kr/privacy">개인정보처리방침</a></p></section>
<p class="foot">이 기록은 놀이 기록이며 학습 능력을 판정한 점수가 아니에요. 게임 안의 보호자 화면에서는 교육 목표·하루 놀이 시간·나이대도 정할 수 있어요.</p></div>`;
  const script = `const $=(s)=>document.querySelector(s);const msg=(t,b)=>{const m=$('#msg');m.textContent=t;m.className='msg'+(b?' bad':'')};
const api=async(path,body)=>{const r=await fetch(path,{method:'POST',headers:{'x-hero':'1','content-type':'application/json'},credentials:'same-origin',body:JSON.stringify(body)});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.message||'잠시 문제가 생겼어요.');return d};
const mail=()=>$('#email').value.trim();
$('#save').onclick=async()=>{try{const d=await api('/api/report/settings',{email:mail(),weekly:$('#weekly').checked});msg(d.email?(d.weekly?'저장했어요. 매주 월요일 아침에 보내 드려요.':'저장했어요.'):'이메일을 지웠어요. 매주 받기도 꺼졌어요.')}catch(e){msg(e.message,1)}};
const LOGIN=${JSON.stringify(String(user.login))},NOPW=${user.nopw ? 1 : 0};
const stretch=async(login,pw)=>{const e=new TextEncoder();const k=await crypto.subtle.importKey('raw',e.encode(pw),'PBKDF2',false,['deriveBits']);const b=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:e.encode('hero-game:'+login),iterations:150000},k,256);return [...new Uint8Array(b)].map((x)=>x.toString(16).padStart(2,'0')).join('')};
$('#delgo').onclick=async()=>{const m=(t,b)=>{const el=$('#delmsg');el.textContent=t;el.className='msg'+(b?' bad':'')};const w=$('#delword').value.trim();if(w!=='삭제')return m('확인 칸에 "삭제"라고 적어 주세요.',1);const pw=NOPW?'':$('#delpw').value;if(!NOPW&&!pw)return m('계정 비밀번호를 적어 주세요.',1);if(!confirm('정말 계정을 지울까요? 되살릴 수 없어요.'))return;$('#delgo').disabled=true;m('지우는 중이에요…');try{await api('/api/account/delete',NOPW?{confirm:w}:{confirm:w,hash:await stretch(LOGIN,pw)});try{localStorage.clear()}catch(e){}document.querySelector('.sheet').innerHTML='<h1>계정을 지웠어요</h1><p>그동안 히어로 탐험대와 함께해 주셔서 고마워요.</p><div class="btns"><a class="btn" href="/">게임으로</a></div>'}catch(e){$('#delgo').disabled=false;m(e.message,1)}};
document.querySelectorAll('[data-mail]').forEach((b)=>{b.onclick=async()=>{if(!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(mail())){$('#email').focus();return msg('보호자 이메일을 먼저 적어 주세요.',1)}b.disabled=true;msg('보내는 중이에요…');try{const d=await api('/api/report/mail',{hero:b.dataset.mail,email:mail(),weekly:$('#weekly').checked});msg(d.sent?mail()+' 로 보냈어요.':(d.message||'보내지 못했어요.'),!d.sent)}catch(e){msg(e.message,1)}b.disabled=false}});`;
  return page('보호자 페이지 · 히어로 탐험대', body, script, nonce);
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), path = url.pathname.replace(/\/+$/, ''), m = req.method;
    try {
      // 보호자가 보는 페이지(브라우저 주소). 그 밖의 /api 가 아닌 주소는 게임 파일이다.
      if (path.startsWith('/report/') && m === 'GET') return await reportPage(env, path.slice(8), url);
      if (path === '/parent' && m === 'GET') return await parentPage(req, env);
      if (!path.startsWith('/api')) return env.ASSETS.fetch(req);
      // 결제 서버가 부르는 주소. 브라우저가 아니라서 x-hero 확인보다 앞에 두고, 값이 틀리면 없는 주소처럼 답한다.
      if (path === '/api/admin/stars/credit' && m === 'POST') return await adminCredit(req, env);
      if (path === '/api/admin/pay/grant' && m === 'POST') return await adminGrant(req, env);
      if (path === '/api/admin/mail/report' && m === 'POST') return await adminMailReport(req, env);
      if (path === '/api/admin/pay/quote' && m === 'POST') return await adminQuote(req, env);
      if (path === '/api/admin/pay/refund' && m === 'POST') return await adminRefund(req, env);
      // 애플 서버 알림(환불·취소). 애플 서버가 보내므로 x-hero 확인보다 앞에 둔다 — 내용은 믿지 않고 거래 번호로 애플에 다시 물어본다.
      if (path === '/api/pay/store/apple-notify' && m === 'POST') return await appleNotify(req, env);
      // 메일의 수신 거부 링크·메일 앱의 원클릭 단추(POST). 서명으로 확인하므로 x-hero 확인보다 앞에 둔다.
      if (path === '/api/mail/unsub' && (m === 'GET' || m === 'POST')) return await mailUnsub(req, env, url);
      if (m !== 'GET') { // 다른 사이트가 몰래 보내는 요청을 막는다
        const origin = req.headers.get('origin');
        if (req.headers.get('x-hero') !== '1' || (origin && origin !== url.origin)) return fail(403, 'origin', '잘못된 요청이에요.');
      }
      if (path === '/api/admin/summary' && m === 'GET') return await adminSummary(req, env);
      if (path === '/api/admin/members' && m === 'GET') return await adminMembers(req, env);
      if (path === '/api/social/providers' && m === 'GET') return json(await providers(env));
      if (path === '/api/social/start' && m === 'GET') return await socialStart(req, env, url);
      if (path === '/api/social/callback' && m === 'GET') return await socialCallback(req, env, url);
      if (path === '/api/social/app-finish' && m === 'POST') return await appLoginFinish(req, env);
      if (path === '/api/identity/config' && m === 'GET') return json(await identityConfig(env));
      if (path === '/api/track' && m === 'POST') return await track(req, env);
      if (path === '/api/signup' && m === 'POST') return await signup(req, env);
      if (path === '/api/login' && m === 'POST') return await login(req, env);
      if (path === '/api/logout' && m === 'POST') return await logout(req, env);
      if (path === '/api/guest' && m === 'GET') return await guestInfo(env);
      if (path.startsWith('/api/guest/art/') && m === 'GET') return await guestArt(env, path.slice(15));
      const user = await whoami(req, env);
      if (path === '/api/me' && m === 'GET') {
        if (user) ctx.waitUntil(logAccess(env, user.id, 'open'));
        return await me(env, user);
      }
      if (!user) return fail(401, 'login', '로그인이 필요해요.');
      if (path === '/api/account/delete' && m === 'POST') return await deleteAccount(req, env, user); // 본인인증 전이어도 지울 수 있다
      if (path === '/api/identity/verify' && m === 'POST') return await identityVerify(req, env, user);
      if (idvOf(env, user).must) return fail(403, 'identity', '본인인증을 먼저 해 주세요.'); // 스위치가 켜진 뒤 가입한 계정은 인증을 마쳐야 쓴다
      if (path === '/api/social/link' && m === 'POST') return await socialLink(req, env, user);
      if (path === '/api/art' && m === 'POST') return await draw(req, env, ctx, user);
      if (path === '/api/stars' && m === 'GET') return json({ paid: await paidOf(env, user.id) });
      if (path === '/api/stars/spend' && m === 'POST') return await spendStars(req, env, user);
      if (path === '/api/pin' && m === 'POST') return await setPin(req, env, user); // 보호자 관리번호 (이용 시간 설정·연장에 쓴다)
      if (path === '/api/time' && m === 'GET') return await timeGet(env, user);
      if (path === '/api/time/tick' && m === 'POST') return await timeTick(req, env, user);
      if (path === '/api/time/limit' && m === 'POST') return await timeLimit(req, env, user);
      if (path === '/api/time/extra' && m === 'POST') return await timeExtra(req, env, user);
      if (path === '/api/pay/gate' && m === 'GET') return await payGate(env, user);
      if (path === '/api/pay/start' && m === 'POST') return await payStart(req, env, user);
      if (path === '/api/pay/history' && m === 'GET') return await payHistory(env, user);
      if (path === '/api/pay/store/config' && m === 'GET') return storeConfig(env); // 앱 결제(구글 플레이 · 애플)
      if (path === '/api/pay/store/start' && m === 'POST') return await storeStart(req, env, user);
      if (path === '/api/pay/store/verify' && m === 'POST') return await storeVerify(req, env, user);
      if (path === '/api/gift' && m === 'POST') return await giftRedeem(req, env, user); // 어린이집 번호
      if (path === '/api/pass/use' && m === 'POST') return await passUse(env, user);
      if (path === '/api/mail' && m === 'GET') return await mailList(env, user);
      if (path === '/api/mail/count' && m === 'GET') return json({ unread: await mailUnread(env, user.id), paid: await paidOf(env, user.id) });
      if (path === '/api/mail/read' && m === 'POST') return await mailRead(req, env, user);
      if (path === '/api/mail/claim' && m === 'POST') return await mailClaim(req, env, user);
      if (path === '/api/mail/withdraw' && m === 'POST') return await mailWithdraw(req, env, user);
      if (path === '/api/mail/nick' && m === 'POST') return await mailNick(req, env, user);
      if (path === '/api/mail/friend' && m === 'POST') return await mailFriend(req, env, user);
      if (path === '/api/mail/send' && m === 'POST') return await mailSend(req, env, user);
      if (path === '/api/mail/delete' && m === 'POST') return await mailDelete(req, env, user);
      if (path === '/api/mail/off' && m === 'POST') return await mailSetOff(req, env, user);
      if (path === '/api/mail/report' && m === 'POST') return await mailReport(req, env, user);
      if (path === '/api/art/report' && m === 'POST') return await artReport(req, env, user);
      if (path === '/api/report/mail' && m === 'POST') return await reportMail(req, env, user, url);
      if (path === '/api/report/settings' && m === 'POST') return await reportSettings(req, env, user);
      const p = path.split('/'); // ['', 'api', 'hero'|'art', hero, art id]
      if (!HERO_ID.test(p[3] || '')) return fail(404, 'none', '없는 주소예요.');
      if (p[2] === 'hero' && p.length === 4) {
        if (m === 'PUT') return await putHero(req, env, user, p[3]);
        if (m === 'DELETE') return await delHero(env, user, p[3]);
      }
      if (p[2] === 'art' && p.length === 4 && m === 'DELETE') return await clearArt(env, user, p[3]);
      if (p[2] === 'report' && p.length === 4) {
        if (m === 'PUT') return await putReport(req, env, user, p[3], url);
        if (m === 'GET') return await reportInfo(env, user, p[3], url);
      }
      if (p[2] === 'art' && p.length === 5 && ART_ID.test(p[4])) {
        if (m === 'PUT') return await putArt(req, env, user, p[3], p[4]);
        if (m === 'GET') return await getArt(env, user, p[3], p[4]);
      }
      return fail(404, 'none', '없는 주소예요.');
    } catch (e) {
      console.log('error', path, String(e && e.stack || e));
      return fail(500, 'server', '잠시 문제가 생겼어요. 다시 해 주세요.');
    }
  },
  // wrangler.jsonc 의 triggers.crons: 매주 월요일 00:00 UTC(한국 09:00) 보호자 기록 메일 / 매일 19:00 UTC(한국 04:00) 구글 환불 회수
  async scheduled(event, env, ctx) {
    if (event.cron === '0 19 * * *') {
      ctx.waitUntil(storeVoided(env).catch((e) => console.log('store voided', String(e && e.stack || e))));
      ctx.waitUntil(purgeAccess(env).catch((e) => console.log('access purge', String(e && e.stack || e))));
    }
    else ctx.waitUntil(weeklyMail(env).catch((e) => console.log('weekly', String(e && e.stack || e))));
  },
};
