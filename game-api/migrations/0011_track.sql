-- 가입 · 결제 측정 (hero-game). worker.js 가 처음 쓸 때 스스로 만들므로 따로 돌리지 않아도 된다.
-- 손으로 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0011_track.sql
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
