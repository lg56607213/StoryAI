-- 앱 결제(구글 플레이 · 애플). 적용: npx wrangler d1 execute hero-game --remote --file game-api/migrations/0007_store.sql
-- channel: web(키움페이) | google | apple. store_token: "google:<purchaseToken>" · "apple:<transactionId>" — 같은 결제로 두 번 지급하지 않게 고유.
ALTER TABLE orders ADD COLUMN channel TEXT NOT NULL DEFAULT 'web';
ALTER TABLE orders ADD COLUMN store_token TEXT;
ALTER TABLE orders ADD COLUMN store_order TEXT; -- 구글 주문번호(GPA.…) · 애플 거래번호. 고객센터에서 찾을 때 쓴다
CREATE UNIQUE INDEX IF NOT EXISTS orders_store_token ON orders (store_token);
