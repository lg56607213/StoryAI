-- 친구 우편 신고 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0009_mail_report.sql
-- 아이가 받은 우편에서 🚩 신고를 누르면 여기에 적고, 그 친구는 바로 '받지 않기'로 바뀌어 더 우편을 못 보낸다.
-- 운영자는 관리자 화면(홈페이지 /admin)에서 보고 처리한다. 신고된 글은 지워도 여기에는 그대로 남는다(확인용).
CREATE TABLE IF NOT EXISTS mail_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mail_id INTEGER NOT NULL UNIQUE,
  reporter INTEGER NOT NULL,         -- 신고한 계정
  reported INTEGER,                  -- 보낸 계정
  reason TEXT NOT NULL,              -- bad(나쁜 말) | scary(무서움) | stranger(모르는 사람) | other
  body TEXT,                         -- 신고 때의 글·스티커 (원본이 지워져도 남게)
  sticker TEXT,
  sent_at INTEGER,
  created INTEGER NOT NULL,
  handled_at INTEGER,                -- 운영자가 처리한 때
  action TEXT                        -- done(확인) | mute(보낸 계정의 친구 우편을 끔)
);
CREATE INDEX IF NOT EXISTS mail_reports_open ON mail_reports (handled_at, created);
