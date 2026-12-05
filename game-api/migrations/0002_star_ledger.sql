-- 충전한 별 장부 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0002_star_ledger.sql
-- 한 줄이 한 번의 일이고, 고치거나 지우지 않는다(덧붙이기만). 남은 충전 별 = 그 계정의 amount 합.
-- 놀아서 모은 별은 여기 없다(게임 저장 안에 그대로). 여기는 돈을 내고 받은 별만 적는다.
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
