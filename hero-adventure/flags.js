/* 돈과 이어지는 스위치. PAY_ENABLED 는 2026-12-08 사용자 지시로 켬(①②③ 끝, ④ 실결제 확인은 켠 뒤 진행). STORY_LOCK 은 2026-12-26 사용자 지시로 켬.

   PAY_ENABLED  보호자 화면 → "별 충전 · 이야기 이용권"의 단추를 '준비 중'에서 '결제하기'로 바꾼다.
                결제 흐름(보호자 확인 덧셈 문제 → 결제수단 한 번 누르기 → 키움페이 결제창 → 승인 확인 → 별·이용권 지급 → 환불)은 다 만들어져 있다.
                켜기 전에: ① 홈페이지 결제 서버(Railway)에 키움페이 운영 값(KIWOOM_CPID, KIWOOM_CANCEL_AUTH_KEY, KIWOOM_API_BASE)
                ② 키움페이 상점관리자에 통지 주소 https://api.todayhero.co.kr/api/pay/kiwoom/notify 등록, 통합 LINK 결제창 사용 요청
                ③ wrangler.jsonc 의 PAY_ENABLED 를 "1" 로 (서버 쪽 스위치) ④ 별 100개를 실제로 결제하고 환불까지 해 보기.
                이 스위치와 서버 쪽 스위치를 함께 켜야 주문을 받는다.

   STORY_LOCK   모험마다 처음 두 편만 무료로 두고, 나머지는 이야기 이용권(1개월 · 1년, 자동 결제 아님)이 있거나 별 200개로 한 편씩 열게 한다.
                꺼져 있으면 아무것도 잠기지 않는다. 켜도 이미 끝낸 이야기와 별로 연 이야기는 그대로 열려 있다.
                켜기 전에: 이용권 결제가 실제로 되어야 한다 (PAY_ENABLED 의 할 일과 같다). */
/* 앱(안드로이드·iOS, hero-app/)에서 열렸는지. 앱은 User-Agent 끝에 "HeroApp/버전" 을 붙인다(capacitor.config.json appendUserAgent).
   스토어 규정상 앱 안에서는 키움페이로 팔 수 없어서, 앱에서는 구글 플레이·애플 결제로 판다(game.js startStorePay, 서버 STORE_ENABLED).
   결제 기능이 없는 옛 앱(0.1)에서는 결제 단추가 '준비 중'으로 보인다. */
window.HERO_APP = navigator.userAgent.indexOf('HeroApp/') >= 0;
window.HERO_FLAGS = Object.freeze({
  PAY_ENABLED: true,
  WEB_PAY: true, // false 면 웹 결제(키움페이) 단추만 '준비 중'으로 바뀐다. 앱의 스토어 결제는 그대로 (wrangler.jsonc 의 WEB_PAY 와 함께)
  STORY_LOCK: true,
  // 스토어 앱(hero-app) 안에서만 쓰는 스위치. 웹은 영향이 없다. 구글 플레이 가족 정책(어린이만 대상인 앱) 때문에 첫 출시는 끈다.
  //   APP_SOCIAL_LOGIN  구글·카카오 간편 로그인. 어린이 대상 앱에는 OAuth 로그인을 넣을 수 없다. 끄면 아이디·비밀번호 로그인만 보인다.
  //   APP_FRIEND_MAIL   친구에게 글을 보내는 우편. 켜려면 보호자가 직접 허락하는 단계와 안전 안내가 먼저 있어야 한다. 끄면 결제한 별 우편만 보인다.
  APP_SOCIAL_LOGIN: false,
  //   APP_PHOTO_ART     아이 사진으로 캐릭터 그리기(Gemini). 그림 AI 약관이 18세 미만이 쓰는 앱에 쓰는 것을 막아서 끈다. 끄면 기본 주인공으로 논다.
  APP_FRIEND_MAIL: false,
  APP_PHOTO_ART: false,
});
