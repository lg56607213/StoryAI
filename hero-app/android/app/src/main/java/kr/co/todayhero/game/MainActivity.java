package kr.co.todayhero.game;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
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
