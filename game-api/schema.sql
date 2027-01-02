-- 히어로 탐험대 계정 DB (Cloudflare D1 `hero-game`)
-- 적용: npx wrangler d1 execute hero-game --remote --file game-api/schema.sql
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  login TEXT NOT NULL UNIQUE,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  created INTEGER NOT NULL,
  gen_total INTEGER NOT NULL DEFAULT 0,
  premium INTEGER NOT NULL DEFAULT 0,      -- 결제 회원(월 구독). 결제 연동 전까지는 손으로 켠다: UPDATE users SET premium = 1 WHERE login = '...'
  sheets INTEGER NOT NULL DEFAULT 0,       -- 사진으로 다 그린 캐릭터 수 (무료 회원은 1명까지)
  sheet_tries INTEGER NOT NULL DEFAULT 0,  -- 사진 캐릭터를 그려 본 횟수
  provider TEXT,                           -- 간편가입: google | kakao (아이디 계정은 비어 있다)
  subject TEXT,                            -- 간편가입: 그쪽에서의 계정 번호
  label TEXT,                              -- 간편가입: 화면에 보여 줄 가린 이름 (구글 · ab***@gmail.com)
  verified_at INTEGER NOT NULL DEFAULT 0,  -- 본인인증을 마친 때 (0 = 안 함)
  need_verify INTEGER NOT NULL DEFAULT 0,  -- 본인인증 스위치가 켜진 뒤 가입했는지 (1 이면 인증을 마쳐야 쓴다)
  adult INTEGER NOT NULL DEFAULT 0         -- 본인인증에서 성인으로 확인됐는지
);
-- 간편가입 계정은 비밀번호가 없다 (hash = '-'). 이미 만든 DB 에는 migrations/0004_social_identity.sql
CREATE UNIQUE INDEX IF NOT EXISTS users_social ON users (provider, subject) WHERE provider IS NOT NULL;
-- 간편 로그인을 시작할 때 적어 두는 표 (10분, 한 번만)
CREATE TABLE IF NOT EXISTS social_state (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  user_id INTEGER,
  agree INTEGER NOT NULL DEFAULT 0,
  created INTEGER NOT NULL
);
-- 이미 만든 DB 에는: ALTER TABLE users ADD COLUMN premium INTEGER NOT NULL DEFAULT 0; (sheets, sheet_tries 도 같은 꼴로)
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY,          -- 쿠키 값의 SHA-256
  user_id INTEGER NOT NULL,
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id);
-- 캐릭터(주인공) 한 명의 저장. data 는 게임 저장 JSON (사진은 넣지 않는다)
CREATE TABLE IF NOT EXISTS heroes (
  user_id INTEGER NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, id)
);
-- 캐릭터마다 그린 그림 (주인공 모습, 옷, 이야기 장면)
CREATE TABLE IF NOT EXISTS art (
  user_id INTEGER NOT NULL,
  hero TEXT NOT NULL,
  id TEXT NOT NULL,
  mime TEXT NOT NULL,
  body BLOB NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, hero, id)
);
-- 하루 그림 수·가입 수·로그인 실패 수 세기
CREATE TABLE IF NOT EXISTS counters (
  k TEXT PRIMARY KEY,
  n INTEGER NOT NULL,
  exp INTEGER NOT NULL
);
-- 충전한 별 장부 (덧붙이기만 한다. 남은 충전 별 = amount 합). 이미 만든 DB 에는 game-api/migrations/0002_star_ledger.sql 을 적용한다
CREATE TABLE IF NOT EXISTS star_ledger (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  amount INTEGER NOT NULL,         -- 받으면 +, 쓰거나 환불하면 -
  kind TEXT NOT NULL,              -- credit(충전) | spend(쓰기) | refund(환불)
  source TEXT,                     -- 충전·환불은 주문 번호, 쓰기는 무엇에 썼는지
  idem TEXT NOT NULL UNIQUE,       -- 같은 일을 두 번 적지 않게 하는 열쇠 (order:주문번호, refund:주문번호, 계정:쓰기열쇠)
  created INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS star_ledger_user ON star_ledger (user_id);
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,             -- 주문 번호. GS… = 별 충전, GP… = 이야기 이용권 (키움페이 ORDERNO 로 그대로 쓴다)
  user_id INTEGER NOT NULL,
  product TEXT NOT NULL,           -- stars100 | stars300 | stars500 | stars1000 | pass1m | pass1y
  stars INTEGER NOT NULL DEFAULT 0,
  days INTEGER NOT NULL DEFAULT 0,
  won INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | paid | refunded
  created INTEGER NOT NULL,
  paid_at INTEGER,
  refund_won INTEGER NOT NULL DEFAULT 0,
  refund_stars INTEGER NOT NULL DEFAULT 0,
  refunded_at INTEGER,
  channel TEXT NOT NULL DEFAULT 'web', -- web(키움페이) | google | apple (migrations/0007)
  store_token TEXT,                -- "google:<purchaseToken>" · "apple:<transactionId>" — 같은 앱 결제로 두 번 지급하지 않게 고유
  store_order TEXT                 -- 구글 주문번호(GPA.…) · 애플 거래번호
);
CREATE INDEX IF NOT EXISTS orders_user ON orders (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS orders_store_token ON orders (store_token);
-- user_pay: 계정마다 한 줄. 보호자 비밀번호(숫자 4자리를 소금 쳐 감싼 값), 이용권이 끝나는 때, 이용권으로 이야기를 연 때.
CREATE TABLE IF NOT EXISTS user_pay (
  user_id INTEGER PRIMARY KEY,
  pin TEXT,
  pin_salt TEXT,
  premium_until INTEGER NOT NULL DEFAULT 0,
  pass_used INTEGER NOT NULL DEFAULT 0
);

-- user_time (migrations/0006_user_time.sql): 보호자 이용 시간 제한. 계정마다 한 줄 — 하루 한도(분, 0 = 제한 없음 = 기본값),
-- 오늘 날짜(한국), 오늘 쓴 초, 보호자가 관리번호로 더 준 초. 날짜가 바뀌면 used_sec·extra_sec 은 0 부터. 관리번호는 user_pay.pin 을 쓴다.
CREATE TABLE IF NOT EXISTS user_time (
  user_id INTEGER PRIMARY KEY,
  limit_min INTEGER NOT NULL DEFAULT 0,
  day TEXT NOT NULL DEFAULT '',
  used_sec INTEGER NOT NULL DEFAULT 0,
  extra_sec INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0
);

-- 보호자에게 보내는 기록 (migrations/0005_reports.sql). users 에는 parent_email, weekly 칸이 더 있다.
CREATE TABLE IF NOT EXISTS reports (
  user_id INTEGER NOT NULL,
  hero TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,   -- /report/<token> 링크. 아는 사람만 본다
  name TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL,           -- 허용한 태그만 남긴 글
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, hero)
);

-- 우편함 (migrations/0008_mail.sql): orders.claimed_at(별 우편을 받은 때), users.nick(우편 이름)·users.mail_off(친구 우편 끔),
-- mail(결제한 별 우편 · 친구 우편), friends(서로 추가한 사이만 우편). 새 DB 에는 이 파일 뒤에 0007 을 적용한다.

-- 가입 · 결제 측정 (migrations/0011_track.sql)
-- track_daily: 날짜 · 링크 이름(?c=) · 일(visit 방문 | lock 잠긴 이야기를 누름 | store 가게를 엶)마다 개수. 누가 왔는지는 적지 않는다.
CREATE TABLE IF NOT EXISTS track_daily (
  day TEXT NOT NULL,
  src TEXT NOT NULL,
  ev TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, src, ev)
);
-- user_src: 가입한 계정이 어느 링크로 왔는지 (이름만). 계정을 지우면 같이 지운다.
CREATE TABLE IF NOT EXISTS user_src (
  user_id INTEGER PRIMARY KEY,
  src TEXT NOT NULL,
  created INTEGER NOT NULL
);

-- 접속 기록: 관리자 화면(todayhero.co.kr/admin → 히어로 탐험대)의 '최근 접속'. 계정 번호 · 때 · 방법만 적는다(IP·기기 없음).
-- 90일이 지나면 매일 새벽 4시(한국)에 지우고, 계정을 지우면 같이 지운다. worker.js 가 표가 없으면 스스로 만들므로 손으로 돌리지 않아도 된다.
CREATE TABLE IF NOT EXISTS access_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  at INTEGER NOT NULL,
  how TEXT NOT NULL              -- signup(가입) | login(로그인) | open(로그인한 채 게임을 엶)
);
CREATE INDEX IF NOT EXISTS access_log_user ON access_log (user_id, at);
CREATE INDEX IF NOT EXISTS access_log_at ON access_log (at);

-- 어린이집 번호 (migrations/0013_gift.sql). gift_use: 번호 순번마다 쓴 횟수. gift_user: 이 계정이 이미 받았다는 표시(어느 번호인지는 적지 않는다).
CREATE TABLE IF NOT EXISTS gift_use (no INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS gift_user (user_id INTEGER PRIMARY KEY, at INTEGER NOT NULL);
