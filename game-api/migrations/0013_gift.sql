-- 어린이집 번호로 이야기 이용권 받기. worker.js 가 처음 쓸 때 스스로 만들므로 따로 돌리지 않아도 된다.
CREATE TABLE IF NOT EXISTS gift_use (no INTEGER PRIMARY KEY, n INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS gift_user (user_id INTEGER PRIMARY KEY, at INTEGER NOT NULL);
