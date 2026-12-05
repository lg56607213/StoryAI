-- 결제 주문 · 보호자 비밀번호 · 이야기 이용권 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0003_orders.sql
-- orders: 보호자가 결제를 시작하면 pending 으로 적고, 결제 서버가 승인을 확인하면 paid, 환불하면 refunded.
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,             -- 주문 번호. GS… = 별 충전, GP… = 이야기 이용권 (키움페이 ORDERNO 로 그대로 쓴다)
  user_id INTEGER NOT NULL,
  product TEXT NOT NULL,           -- stars100 | stars300 | stars500 | stars1000 | pass1m
  stars INTEGER NOT NULL DEFAULT 0,
  days INTEGER NOT NULL DEFAULT 0,
  won INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending', -- pending | paid | refunded
  created INTEGER NOT NULL,
  paid_at INTEGER,
  refund_won INTEGER NOT NULL DEFAULT 0,
  refund_stars INTEGER NOT NULL DEFAULT 0,
  refunded_at INTEGER
);
CREATE INDEX IF NOT EXISTS orders_user ON orders (user_id);
-- user_pay: 계정마다 한 줄. 보호자 비밀번호(숫자 4자리를 소금 쳐 감싼 값), 이용권이 끝나는 때, 이용권으로 이야기를 연 때.
CREATE TABLE IF NOT EXISTS user_pay (
  user_id INTEGER PRIMARY KEY,
  pin TEXT,
  pin_salt TEXT,
  premium_until INTEGER NOT NULL DEFAULT 0,
  pass_used INTEGER NOT NULL DEFAULT 0
);
