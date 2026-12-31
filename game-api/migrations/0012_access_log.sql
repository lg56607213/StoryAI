-- 접속 기록: 관리자 화면(todayhero.co.kr/admin → 히어로 탐험대)의 '최근 접속'. 계정 번호 · 때 · 방법만 적는다(IP·기기 없음).
-- 90일이 지나면 매일 새벽 4시(한국)에 지우고, 계정을 지우면 같이 지운다. worker.js 가 표가 없으면 스스로 만들므로 손으로 돌리지 않아도 된다.
CREATE TABLE IF NOT EXISTS access_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  at INTEGER NOT NULL,
  how TEXT NOT NULL              -- signup(가입) | login(로그인) | open(로그인한 채 게임을 엶)
);
CREATE INDEX IF NOT EXISTS access_log_user ON access_log (user_id, at);
CREATE INDEX IF NOT EXISTS access_log_at ON access_log (at);
