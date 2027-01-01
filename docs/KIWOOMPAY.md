# 키움페이 결제 연동 (페이지 링크)

가맹점 제공 매뉴얼(신용카드D·신용카드K·카카오페이·계좌이체·휴대폰·가상계좌 LINK V1.0, 2022-10) 기준으로 붙였다.
홈페이지(동화책)와 게임(별 충전·이야기 이용권)이 같은 결제 서버(api.todayhero.co.kr)와 같은 CPID 를 쓴다.

## 흐름

1. 브라우저가 `POST /api/pay/kiwoom/prepare/{job}?type=P|M&method=CARD|KAKAOPAY|BANK|MOBILE|VACCOUNT` 로 결제창 값을 받는다.
   금액은 서버가 계산한다(Pricing·GameProduct). 응답의 `action` 은 결제수단별 키움페이 JSP 주소, `fields` 는 그대로 POST 할 항목.
2. 브라우저가 `action` 으로 폼을 POST 한다(PC 는 `KIWOOMPAY` 팝업, 모바일은 현재 창).
3. 고객이 결제를 마치면 키움페이가 **DB처리URL** 을 GET 으로 부른다: `https://api.todayhero.co.kr/api/pay/kiwoom/notify`
   - 서버는 키움페이 IP(27.102.213.200~209)인지, 주문번호·금액이 맞는지, 거래번호(DAOUTRX)가 처음인지 확인하고
     `<RESULT>SUCCESS</RESULT>` 를 답한다. 실패하면 키움페이가 3분마다 1시간 동안 다시 부른다.
   - 홈페이지 주문(TH…)은 전체 제작을 시작하고, 게임 주문(GS…/GP…)은 게임 서버에 별·이용권 지급을 요청한다.
4. 결제창은 `HOMEURL`(성공) / `FAILURL` / `CLOSEURL` 로 고객을 돌려보낸다. 홈페이지는 `/pay/return?job=…`, 게임은 `/?pay=done`.

가상계좌는 두 번 통지가 온다: 계좌 발급(`PAYMETHOD=VACCOUNTISSUE`, 계좌를 적어 둠) → 입금(`VACCOUNT`, 이때 승인 처리).
은행 쪽 취소(`VACCOUNTCANCEL`)도 받아 취소로 적는다.

## 상점관리자에서 할 일 (한 번)

1. 고객지원 → 연동정보설정 → **DB처리URL** 에 `https://api.todayhero.co.kr/api/pay/kiwoom/notify` 등록.
2. 상품구분(디지털/실물)을 계약과 맞춘다. 홈페이지 실물책 주문은 `2`, 나머지는 `1` 을 보낸다.
   상점이 한 구분만 쓰면 Railway 에 `KIWOOM_PRODUCT_TYPE=1`(또는 2)로 고정한다. (불일치면 9102 오류)
3. 취소 API 를 쓰려면 결제연동키를 받아 `KIWOOM_CANCEL_AUTH_KEY` 에 넣는다. 없으면 상점관리자에서 취소한다.

## Railway 환경변수

| 변수 | 값 | 설명 |
|---|---|---|
| `PAYMENT_PROVIDER` | `kiwoom` | 결제 화면 켜기(`none` 이면 결제 없이 생성) |
| `KIWOOM_CPID` | 가맹점 ID | 비우면 결제창을 열지 않는다 |
| `KIWOOM_LINK_BASE` | `https://ssltest.kiwoompay.co.kr` → 운영 `https://ssl.kiwoompay.co.kr` | 결제창 서버. 운영 전환은 이 값 하나 |
| `KIWOOM_CARD_METHOD` | `CARD`(신용카드D) 또는 `CARDK`(신용카드K) | 계약한 카드 상품 |
| `KIWOOM_METHODS` | 운영: `CARD,KAKAOPAY,NAVERPAY,SAMSUNGPAY,APPLEPAY,BANK` | 화면에 보일 수단. 계약 안 한 것은 뺀다. 네이버페이·삼성페이·애플페이는 개별 결제창(JSP)이 없어 **통합결제 LINK**(`KIWOOM_API_BASE/pay/hash` → `/pay/linkEnc`, 매뉴얼 V3.8)로 연다 |
| `KIWOOM_PRODUCT_TYPE` | 비움 / `1` / `2` | 상품구분 고정 |
| `KIWOOM_NOTIFY_IPS` | `27.102.213.200-27.102.213.209` | 통지 허용 IP. 테스트 서버 통지가 다른 IP 에서 오면 그 IP 를 더한다(쉼표). 비우면 검사 안 함 |
| `KIWOOM_CANCEL_AUTH_KEY` | 결제연동키 | 취소 API(선택) |
| `KIWOOM_API_BASE` | `https://apitest.kiwoompay.co.kr` → 운영 `https://api.kiwoompay.co.kr` | 취소 API·통합결제 LINK 서버. 비우면 테스트 서버라 운영에서 결제한 것을 취소할 수 없다(시작할 때 기록에 경고가 남는다) |

게임 쪽(Cloudflare `storyai` Worker)은 `PAY_ENABLED=1`, 게임 `flags.js` 의 `PAY_ENABLED: true` 를 같이 켜야 보호자 화면에 결제 단추가 산다.

## 2026-12-08 운영 상태

- 상점: 주식회사 제이디엔드 CPID `CJD26876`(사용자의 다른 회사 명의). 계약 수단: 계좌이체·신용카드(D)·카카오페이·네이버페이·삼성페이·애플페이. 휴대폰·가상계좌 없음.
- 상점관리자 연동정보설정에 06·19·24·26·28·30 모두 통지 URL `https://api.todayhero.co.kr/api/pay/kiwoom/notify` 등록, 취소통지는 '아니오'(취소는 취소 API 로 직접. 통지가 와도 승인으로 다루지 않고 환불로 적는다).
- 게임 상품(부가세 포함 결제 금액): 별 100개 1,000원→**1,100원**, 200개 1,800원→**1,980원**, 300개 2,500원→**2,750원**, 이야기 이용권(화면에도 부가세 포함 값) 1개월 **9,900원**, 1년 **59,000원**(2026-12-26부터. 그전에는 1개월 5,390원). 세 곳(game.js `STAR_PACKS`/`PASSES`, worker.js `PRODUCTS`, `GameProduct`)이 같아야 한다.
- 게임 결제 전 보호자 확인은 비밀번호가 아니라 **덧셈 문제**(Worker `/api/pay/gate` 가 낸 두 수의 합을 `/api/pay/start` 에 함께 보냄, 10분 안에만 유효).
- 삼성페이·애플페이 취소는 PAYMETHOD `CARD` 로 보낸다(`KiwoomLink.Method.cancelNameOf`).

## 환불이 거절될 때

- `FAIL,FAIL`: 상점관리자(고객지원 > 기술지원 > 연동정보설정)에 그 결제수단의 암호화 키가 등록되지 않았다.
- `9029`(상점의 취소가능 금액 부족): 결제일이 지난 취소는 취소하는 날의 매출에서 빠진다. 게임·코인 환불은 접수만 해 두고(`refund_requested_at`) `RefundRetryJob` 이 하루 다섯 번(9:30, 13:30, 17:30, 20:30, 23:30) 다시 취소한다.
  - 평일 10시, 18시에 안 된 것만 모아 `REFUND_MAIL`(비우면 `COIN_REFUND_MAIL`)로 메일을 보낸다. 게임은 접수 2영업일 뒤부터(법정 3영업일), 코인은 바로(약속 1영업일).
  - 급하면 상점관리자에서 취소하고, 모자라면 '입금 후 취소'를 신청해 당일 23:59 까지 입금한다. 끝나면 관리자 화면에서 '환불 반영'.
  - 결과를 모르는 취소는 자동으로 다시 보내지 않는다(이미 취소됐을 수 있다).
- 결제 취소 통지(`…CANCEL`)가 오면 거래번호로 게임·코인 환불을 적는다. 책 주문은 기록만 남긴다.

## 테스트 순서

1. Railway 에 테스트 CPID 와 `KIWOOM_LINK_BASE=https://ssltest.kiwoompay.co.kr` 를 넣고 배포.
2. 홈페이지에서 책 주문 → 결제하기 → 결제수단마다 결제창이 열리는지(매뉴얼 1단계).
3. 결제를 끝내고 Railway 로그에서 `결제 통지 ip=… → SUCCESS` 를 확인. `허용되지 않은 IP` 가 찍히면 그 IP 를 `KIWOOM_NOTIFY_IPS` 에 더한다.
4. 관리자 화면(/admin)에서 결제 내역·환불 단추 확인.
5. 운영 CPID 로 바꾸고 `KIWOOM_LINK_BASE` 를 `https://ssl.kiwoompay.co.kr` 로 바꿔 실결제 1건 → 취소.

## 코드

- `backend/.../payment/KiwoomLink.java` — 결제수단별 주소 경로·보낼 항목(매뉴얼 표 그대로).
- `backend/.../payment/KiwoomPayClient.java` — 설정, 결제창 주소, 통합 LINK 해시(`linkFields`/`linkHash`), 통지 IP 검사, 취소 API.
- `backend/.../payment/PaymentService.java`, `PaymentController.java` — 홈페이지 결제·통지.
- `backend/.../game/GamePayService.java` — 게임 결제·통지·환불.
- `frontend/src/PaymentCheckout.tsx` — 결제수단 고르기·결제창 열기. `App.tsx` — 돌아온 뒤 처리(가상계좌 안내 포함).
- 게임: `game-api/worker.js` `payStart`, `hero-adventure/game.js` `askPin`·`payReturn`.

## 코인레이더(www.coininvest.co.kr) 결제 — 같은 상점(CPID) 공유 (2026-12-17)
같은 사업자(제이디엔드)가 운영하는 코인레이더의 이용권·AI 충전금도 이 서버가 키움페이와 주고받는다. 통지 주소는 상점당 하나라서 주문번호 앞 글자로 나눈다: `CW…` 7일 이용권, `CC…` AI 충전.

1. 코인 서버가 주문을 만들고 Ed25519 로 서명해 `POST /api/coin/pay/prepare` 로 보낸다(서명 대상 `orderNo|login|product|amount|ts`, ±300초). 공개키는 `storyai.coin.sign-public-key`(환경변수 `COIN_SIGN_PUBLIC_KEY`로 바꿀 수 있음), 서명이 틀리면 404.
2. 금액은 이 서버의 상품표(`CoinProduct`)와 맞아야 한다. 가상계좌는 받지 않는다. 돌아갈 주소는 `{storyai.coin.base-url}/subscribe?pay=done|fail|cancel`.
3. 키움페이 통지가 오면 `PaymentService.handleNotify` 가 `CoinPayService` 로 넘기고, PAID 로 기록한 뒤 코인 서버 `POST /api/billing/notify {orderNo}` 를 부른다(비밀값 없음).
4. 코인 서버는 그 말을 믿지 않고 `GET /api/coin/pay/status?orderNo=` 로 직접 확인(상태·금액·상품)한 뒤 한 번만 지급한다.
5. 관리자: `GET /api/admin/coin-payments`, 전액 취소 `POST /api/admin/coin-payments/{id}/refund`. 취소 뒤 코인 서버 관리자 페이지에서 기간·충전금을 직접 뺀다.

6. 충전금 환불 요청: 코인 서버가 서명한 `POST /api/coin/refund-request {reqNo(CR…), login, amount, ts, signature, detail}` → `storyai.coin.refund-mail`(기본 jdgp@jdgp.co.kr)로 메일(EmailNotifier: Resend 또는 SMTP). 같은 요청번호는 한 번만 보낸다. 메일 수단이 없으면 503 을 돌려 코인 서버가 요청을 되돌린다.

표 `coin_payment`(JPA 자동 생성). Railway 환경변수는 바꾸지 않아도 된다(기본값 사용).

## 자동결제(월 이용권) 설계 — 아직 만들지 않음

키움페이 답(카드 정기결제가 우리 계약에 들어 있는지, 연동 문서)을 받은 뒤 만든다. 지금 월 이용권은 30일짜리 한 번 결제다.

1. **파는 것:** 월 9,900원만 자동결제. 1년 59,000원은 한 번 결제로 남긴다. 이미 산 30일 이용권은 자동결제로 바꾸지 않는다.
2. **동의:** 결제 직전에 "매월 9,900원이 자동으로 결제됩니다", 다음 결제일, 해지 방법을 보여 주고 따로 표시(기본은 꺼짐)를 받는다.
3. **적는 곳:** 게임 D1 에 `subs`(user_id, status, next_at, price, agreed_at, canceled_at). 카드 대신 쓰는 키(빌키)는 결제 서버(PostgreSQL)에만 암호화해 두고 게임 서버와 로그에 남기지 않는다.
4. **결제:** 결제 서버가 하루 한 번 `next_at` 이 된 것을 결제한다. 주문번호는 `GP<회원>-<YYYYMM>` 처럼 달마다 하나로 고정해 두 번 빠지지 않게 하고, 지급은 지금의 `/api/admin/pay/grant` 를 그대로 쓴다.
5. **알림:** 결제 3일 전 보호자 이메일(금액, 날짜, 해지 링크). 이메일이 없으면 자동결제를 받지 않는다.
6. **해지:** 보호자 화면과 `/parent` 에서 한 번에. 해지해도 이미 결제한 기간은 끝까지 쓴다.
7. **실패:** 1일, 3일 뒤 다시 시도하고 안 되면 멈춘 뒤 메일로 알린다. 그동안 새 이야기만 잠기고 끝낸 이야기와 저장은 그대로다.
8. **함께 바꿀 문구:** 게임 가게와 결제 화면의 "자동으로 다시 결제되지 않아요"(월 상품만), 이용약관 제7조의2, 환불정책, 개인정보처리방침(결제용 키 보관).
