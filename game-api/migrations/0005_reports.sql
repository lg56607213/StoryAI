-- 보호자에게 보내는 기록(hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0005_reports.sql
-- reports: 캐릭터 하나에 기록 한 장. 게임이 올린 글(HTML, 서버가 허용한 태그만 남긴다)을 두고, 링크(token)를 아는 사람만 /report/<token> 에서 본다.
--          보낼 때마다 지금 기록으로 새로 올리고 링크는 그대로 둔다.
-- users 에 붙는 칸: 보호자 이메일(parent_email), 매주 월요일 아침에 받을지(weekly).
CREATE TABLE IF NOT EXISTS reports (
  user_id INTEGER NOT NULL,
  hero TEXT NOT NULL,
  token TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL DEFAULT '',
  html TEXT NOT NULL,
  updated INTEGER NOT NULL,
  PRIMARY KEY (user_id, hero)
);
ALTER TABLE users ADD COLUMN parent_email TEXT;
ALTER TABLE users ADD COLUMN weekly INTEGER NOT NULL DEFAULT 0;
