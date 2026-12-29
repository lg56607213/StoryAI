# 히어로 탐험대 앱 (hero-app)

Capacitor 8 안드로이드 앱. **게임 화면(html, js, css, 그림)은 앱 안에 들어 있고**, 계정과 저장(`/api`), 목소리 녹음(mp3 약 280MB), 보호자 페이지만 https://game.todayhero.co.kr 에서 받는다.
웹사이트를 그대로 여는 앱은 플레이스토어가 거절할 수 있어서 0.3 에서 바꿨다.

- `copy-game.mjs` 가 `hero-adventure/` 를 `www/` 로 복사한다(`npm run sync`, `apk`, `aab` 가 먼저 부른다. `www/` 는 git 에 올리지 않음).
- 앱 화면의 주소를 운영 게임과 같게 두고(`capacitor.config.json` 의 hostname), 앱 안에 없는 파일만 `MainActivity.java` 가 서버로 보낸다. 로그인 쿠키와 서버의 출처 확인은 웹과 같다.
- **게임을 고쳐 배포해도 앱 화면은 바뀌지 않는다. 앱도 versionCode 를 올려 다시 내야 한다.** 이미 깔린 앱이 옛 화면으로 돌기 때문에 서버 `/api` 의 모양과 예전 목소리 파일(`assets/voice/*.mp3`)은 함부로 없애지 않는다.
- 앱 표시: User-Agent 끝에 `HeroApp/0.1` → `hero-adventure/flags.js` 가 `window.HERO_APP` 으로 읽어 **앱 안에서는 결제(PAY_ENABLED)를 끈다**. 스토어 결제를 붙이면 그때 다시 켠다.
- 가로 고정(`sensorLandscape`), 상태바·내비게이션바 숨김(SystemBars hidden).
- 앱 안의 화면을 못 열 때만 `offline.html` 안내 화면(server.errorPath).

## 빌드 (Windows, 관리자 권한 불필요)

필요한 것: JDK 21, Android SDK(platform 36, build-tools). 이 PC에는 `%LOCALAPPDATA%\AppBuild\jdk\jdk-21.0.13.1+2`, `%LOCALAPPDATA%\Android\Sdk` 에 있다.

```bash
cd hero-app
npm ci
export JAVA_HOME="$LOCALAPPDATA/AppBuild/jdk/jdk-21.0.13.1+2" ANDROID_HOME="$LOCALAPPDATA/Android/Sdk"
npm run sync
cd android && ./gradlew.bat assembleDebug   # → app/build/outputs/apk/debug/app-debug.apk
```

## 알려진 한계 (다음 단계)
- 구글·카카오 로그인(0.3부터): 구글은 앱 속 웹뷰 로그인을 막으므로 **휴대폰 브라우저(Custom Tabs, `@capacitor/browser`)로 로그인**하고,
  끝나면 `kr.co.todayhero.game://login?code=…` 로 앱에 돌아온다(`@capacitor/app` 의 appUrlOpen, AndroidManifest 의 intent-filter).
  앱은 시작할 때 비밀 값 v 를 만들고 sha256(v) 만 서버에 보내며, 돌아온 번호는 v 를 가진 이 앱만 `/api/social/app-finish` 로 로그인으로 바꾼다.
  서버 쪽은 `game-api/migrations/0010_app_login.sql` 을 운영 D1 에 적용해야 켜진다(적용 전에는 예전처럼 브라우저 로그인만).
  옛 앱(0.2, 플러그인 없음)에서는 간편 로그인 단추를 숨긴다. 간편 로그인 '잇기'는 앱에서 하지 않는다(브라우저에서).
- iOS 를 낼 때: 구글·카카오 로그인이 있으면 '애플로 로그인'도 넣어야 한다(심사 4.8), 앱 주소(kr.co.todayhero.game)를 Info.plist URL Types 에.
- 앱 아이콘·시작 화면은 `python make-icons.py` 로 게임 아이콘에서 만든다.
- 스토어 등록용 서명: 업로드 키(`hero-upload.jks`)는 저장소 밖 PC 에 두고 `android/keystore.properties` 에 적는다(git 에 올리지 않음). 만든 뒤 `npm run aab`.
- 첫 출시(어린이 대상, 구글 가족 정책): 앱 안에서는 간편 로그인과 친구 우편을 끈다 — `hero-adventure/flags.js` 의 `APP_SOCIAL_LOGIN`, `APP_FRIEND_MAIL`.
