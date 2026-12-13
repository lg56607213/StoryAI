-- 우편함 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0008_mail.sql
-- ① 결제한 별은 장부에 바로 넣지 않고 우편으로 보낸다. 우편을 '받기' 하면 그때 장부(star_ledger)에 들어간다.
--    받기 전(결제한 날부터 7일 안)에는 보호자가 우편함에서 청약철회(카드 취소)를 할 수 있고, 받은 뒤에는 청약철회가 안 된다.
-- ② 친구끼리 주고받는 우편. 서로 친구로 추가한 사이(friends 두 줄)만 보낼 수 있다.
-- ③ 우편 이름(nick): 친구가 나를 찾는 이름. 간편가입 계정의 아이디(g_…, k_…)는 알려 줄 수 없어서 따로 둔다.

-- 이미 결제한 별 주문은 장부에 들어가 있으니 '받은 것'으로 적어 둔다.
ALTER TABLE orders ADD COLUMN claimed_at INTEGER;
UPDATE orders SET claimed_at = paid_at WHERE stars > 0 AND status IN ('paid', 'refunded') AND claimed_at IS NULL;

CREATE TABLE IF NOT EXISTS mail (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  to_user INTEGER NOT NULL,
  from_user INTEGER,                 -- 친구 우편이면 보낸 계정, 결제·알림 우편이면 NULL
  kind TEXT NOT NULL,                -- pay(결제한 별) | msg(친구 우편)
  order_id TEXT UNIQUE,              -- pay: 주문 번호 (주문 하나에 우편 하나)
  stars INTEGER NOT NULL DEFAULT 0,  -- pay: 받을 별
  body TEXT,                         -- msg: 글 (60자까지, 걸러 낸 뒤)
  sticker TEXT,                      -- msg: 스티커 이모지
  created INTEGER NOT NULL,
  read_at INTEGER,
  claimed_at INTEGER,                -- pay: 받은 때 (이때부터 청약철회 안 됨)
  lock_at INTEGER,                   -- pay: 청약철회를 처리하는 중 (그동안은 받기를 막는다)
  gone_at INTEGER                    -- 지운 때 / pay: 청약철회로 사라진 때
);
CREATE INDEX IF NOT EXISTS mail_to ON mail (to_user, created);

CREATE TABLE IF NOT EXISTS friends (
  user_id INTEGER NOT NULL,
  friend_id INTEGER NOT NULL,
  state INTEGER NOT NULL DEFAULT 1,  -- 1 친구로 추가 · 2 받지 않기(친구 신청을 거절하거나 친구를 뺌)
  created INTEGER NOT NULL,
  PRIMARY KEY (user_id, friend_id)
);
CREATE INDEX IF NOT EXISTS friends_friend ON friends (friend_id);

ALTER TABLE users ADD COLUMN nick TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS users_nick ON users (nick) WHERE nick IS NOT NULL;
ALTER TABLE users ADD COLUMN mail_off INTEGER NOT NULL DEFAULT 0; -- 1 이면 친구 우편을 보내지도 받지도 않는다 (보호자 화면)
