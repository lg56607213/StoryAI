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
  sheet_tries INTEGER NOT NULL DEFAULT 0   -- 사진 캐릭터를 그려 본 횟수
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
