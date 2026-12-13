-- 앱 안 간편 로그인 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0010_app_login.sql
-- 구글은 앱 속 웹뷰 로그인을 막는다 → 앱은 휴대폰 브라우저(Custom Tabs)로 로그인하고, 끝나면 한 번 쓰는 번호(code)를 들고 앱으로 돌아온다.
-- 앱은 시작할 때 비밀 값 v 를 만들어 두고 sha256(v) 만 보낸다(app). 돌아온 번호는 v 를 가진 앱만 로그인으로 바꿀 수 있다(다른 앱이 가로채도 못 씀).
ALTER TABLE social_state ADD COLUMN app TEXT;
CREATE TABLE IF NOT EXISTS app_login (
  code TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  ch TEXT NOT NULL,          -- sha256(v)
  why TEXT NOT NULL,         -- in | new
  created INTEGER NOT NULL
);
