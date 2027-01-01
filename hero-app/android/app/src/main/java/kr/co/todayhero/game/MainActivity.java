package kr.co.todayhero.game;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import java.io.IOException;
import java.io.InputStream;

/**
 * 게임 화면은 앱 안(assets/public)에서 열고, 앱 안에 없는 것(/api 계정과 저장, 목소리 mp3, 보호자 페이지)만 서버에서 받는다.
 * 앱 화면의 주소를 운영 게임과 같은 https://game.todayhero.co.kr 로 두므로(capacitor.config.json 의 hostname)
 * 로그인 쿠키와 서버의 출처 확인이 브라우저에서와 똑같이 동작한다.
 */
public class MainActivity extends BridgeActivity {

    @Override
    protected void load() {
        super.load();
        bridge.setWebViewClient(new GameWebViewClient(bridge));
    }

    /** 알림이나 다른 앱, 자판에서 돌아올 때마다 위아래 표시줄을 다시 숨긴다. */
    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /**
     * SystemBars(hidden) 플러그인은 켤 때 한 번만 숨긴다. 그 뒤 가장자리를 쓸면 상태 표시줄과 내비게이션 단추가 나와
     * 그대로 남고 게임 높이가 줄어든다. 쓸었을 때 잠깐만 겹쳐 보였다가 저절로 사라지게 한다.
     */
    private void hideSystemBars() {
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        bars.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }

    private class GameWebViewClient extends BridgeWebViewClient {

        private final String host;

        GameWebViewClient(Bridge bridge) {
            super(bridge);
            host = bridge.getHost();
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            // null 을 돌려주면 웹뷰가 평소처럼 서버로 보낸다.
            if (host.equalsIgnoreCase(url.getHost()) && !isInternal(url.getPath()) && !isBundled(request)) return null;
            return super.shouldInterceptRequest(view, request);
        }

        /** Capacitor 가 스스로 쓰는 주소(_capacitor_file_ 등)는 원래 처리에 맡긴다. */
        private boolean isInternal(String path) {
            return path != null && path.startsWith("/_capacitor_");
        }

        private boolean isBundled(WebResourceRequest request) {
            if (!"GET".equalsIgnoreCase(request.getMethod())) return false;
            String path = request.getUrl().getPath();
            if (path == null || path.isEmpty() || path.equals("/")) return true;
            if (path.startsWith("/api/")) return false;
            try (InputStream file = getAssets().open("public" + path)) {
                return true;
            } catch (IOException e) {
                return false;
            }
        }
    }
}
