-- 간편가입(구글·카카오) · 본인인증 (hero-game). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0004_social_identity.sql
-- users 에 붙는 칸: 어느 간편 로그인의 어느 계정인지(provider, subject), 화면에 보여 줄 가린 이름(label),
--                  본인인증을 마친 때(verified_at), 가입할 때 본인인증이 필요했는지(need_verify), 성인인지(adult).
-- 간편가입 계정은 비밀번호가 없다 (hash = '-'). 아이디·비밀번호 계정에 구글을 이으면 둘 다로 로그인할 수 있다.
ALTER TABLE users ADD COLUMN provider TEXT;
ALTER TABLE users ADD COLUMN subject TEXT;
ALTER TABLE users ADD COLUMN label TEXT;
ALTER TABLE users ADD COLUMN verified_at INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN need_verify INTEGER NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN adult INTEGER NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS users_social ON users (provider, subject) WHERE provider IS NOT NULL;
-- 간편 로그인을 시작할 때 적어 두는 표. 돌아왔을 때 쿠키의 값과 맞는 줄이 있어야 받아 준다 (10분, 한 번만).
CREATE TABLE IF NOT EXISTS social_state (
  state TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  user_id INTEGER,                 -- 이미 로그인한 계정에 잇는 때에만
  agree INTEGER NOT NULL DEFAULT 0, -- 보호자 동의에 표시했는지 (새 계정을 만들 때 필요)
  created INTEGER NOT NULL
);
