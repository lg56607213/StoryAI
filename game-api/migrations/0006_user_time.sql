-- 보호자 이용 시간 제한 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0006_user_time.sql
-- user_time: 계정마다 한 줄. 하루 이용 한도(분, 0 = 제한 없음 = 기본값), 오늘 날짜(한국), 오늘 쓴 초, 보호자가 관리번호로 더 준 초.
-- 날짜가 바뀌면 used_sec·extra_sec 은 0 부터 다시 센다. 보호자 관리번호는 user_pay.pin(소금 친 해시)을 그대로 쓴다.
CREATE TABLE IF NOT EXISTS user_time (
  user_id INTEGER PRIMARY KEY,
  limit_min INTEGER NOT NULL DEFAULT 0,
  day TEXT NOT NULL DEFAULT '',
  used_sec INTEGER NOT NULL DEFAULT 0,
  extra_sec INTEGER NOT NULL DEFAULT 0,
  updated INTEGER NOT NULL DEFAULT 0
);
