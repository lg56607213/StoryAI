package com.storyai.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Arrays;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;
import java.util.function.LongSupplier;
import java.util.regex.Pattern;

/**
 * 게임(game.todayhero.co.kr)의 간편가입 — 홈페이지의 구글/카카오 로그인을 그대로 빌려 쓴다.
 *
 * 흐름: 게임 서버가 /api/game/login/start 로 보낸다 → 여기서 "게임으로 돌아갈 것"을 세션에 적어 두고
 * 평소의 /oauth2/authorization/{provider} 로 넘긴다(등록된 리다이렉트 주소는 그대로) → 로그인이 끝나면
 * 한 번만 쓸 수 있는 짧은 코드(2분)를 만들어 게임으로 돌려보낸다 → 게임 서버가 비밀 값을 들고
 * /api/game/login/exchange 에서 그 코드를 "누구인지"로 바꿔 간다.
 *
 * 돌아갈 주소는 게임 주소의 /api/social/callback 하나뿐이다(다른 곳으로는 보내지 않는다).
 * 코드는 이 서버의 메모리에만 있다 — 서버가 한 대라는 전제. 여러 대가 되면 DB 로 옮겨야 한다.
 */
@Component
public class GameLoginService {

    static final String SESSION_KEY = "gameLogin";
    static final String CALLBACK_PATH = "/api/social/callback";
    static final long PENDING_MS = 10 * 60 * 1000L;
    static final long CODE_MS = 2 * 60 * 1000L;
    private static final int MAX_CODES = 5000;
    private static final Pattern STATE = Pattern.compile("^[A-Za-z0-9_-]{16,128}$");
    private static final Pattern PROVIDER = Pattern.compile("^(google|kakao)$");

    /** 로그인을 마친 사람. subject 는 그 서비스가 주는 바뀌지 않는 계정 번호. */
    public record Identity(String provider, String subject, String email, String name) {
    }

    private record Issued(Identity who, String state, long exp) {
    }

    private final Map<String, Issued> codes = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final List<String> origins;
    private final String defaultReturn;
    private final LongSupplier now;

    @Autowired
    public GameLoginService(@Value("${storyai.game.base-url:https://game.todayhero.co.kr}") String gameBase,
                            @Value("${storyai.game.login-origins:}") String extraOrigins) {
        this(gameBase, extraOrigins, System::currentTimeMillis);
    }

    GameLoginService(String gameBase, String extraOrigins, LongSupplier now) {
        String base = gameBase.replaceAll("/+$", "");
        List<String> list = new java.util.ArrayList<>();
        list.add(originOf(base));
        if (extraOrigins != null && !extraOrigins.isBlank()) {
            Arrays.stream(extraOrigins.split("\\s*,\\s*")).map(GameLoginService::originOf)
                    .filter(o -> o != null).forEach(list::add);
        }
        list.removeIf(o -> o == null);
        this.origins = List.copyOf(list);
        this.defaultReturn = base + CALLBACK_PATH;
        this.now = now;
    }

    public static boolean validProvider(String provider) {
        return provider != null && PROVIDER.matcher(provider).matches();
    }

    public static boolean validState(String state) {
        return state != null && STATE.matcher(state).matches();
    }

    public String defaultReturn() {
        return defaultReturn;
    }

    /** 돌아갈 주소가 허용된 게임 주소의 콜백인지. 물음표·조각이 붙은 주소도 받지 않는다. */
    public boolean allowedReturn(String url) {
        if (url == null || url.isBlank()) {
            return false;
        }
        try {
            URI u = URI.create(url);
            return u.getRawQuery() == null && u.getRawFragment() == null && u.getRawUserInfo() == null
                    && CALLBACK_PATH.equals(u.getRawPath()) && origins.contains(originOf(url));
        } catch (Exception e) {
            return false;
        }
    }

    private static String originOf(String url) {
        try {
            URI u = URI.create(url.trim());
            if (u.getScheme() == null || u.getHost() == null) {
                return null;
            }
            String scheme = u.getScheme().toLowerCase(Locale.ROOT);
            if (!scheme.equals("https") && !scheme.equals("http")) {
                return null;
            }
            return scheme + "://" + u.getHost().toLowerCase(Locale.ROOT) + (u.getPort() > 0 ? ":" + u.getPort() : "");
        } catch (Exception e) {
            return null;
        }
    }

    /** 로그인을 시작하기 전에 "게임으로 돌아갈 것"을 세션에 적는다. */
    public void remember(HttpSession session, String provider, String state, String returnUrl) {
        HashMap<String, String> m = new HashMap<>();
        m.put("provider", provider);
        m.put("state", state);
        m.put("return", returnUrl);
        m.put("at", Long.toString(now.getAsLong()));
        session.setAttribute(SESSION_KEY, m);
    }

    /** 세션에 적어 둔 것을 꺼내고 지운다. 없거나 오래됐으면 빈 값. */
    @SuppressWarnings("unchecked")
    private Optional<Map<String, String>> take(HttpServletRequest request) {
        HttpSession session = request.getSession(false);
        if (session == null) {
            return Optional.empty();
        }
        Object v = session.getAttribute(SESSION_KEY);
        if (!(v instanceof Map<?, ?>)) {
            return Optional.empty();
        }
        session.removeAttribute(SESSION_KEY);
        Map<String, String> m = (Map<String, String>) v;
        long at;
        try {
            at = Long.parseLong(m.getOrDefault("at", "0"));
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
        if (now.getAsLong() - at > PENDING_MS || !allowedReturn(m.get("return")) || !validState(m.get("state"))) {
            return Optional.empty();
        }
        return Optional.of(m);
    }

    /** 로그인 성공 뒤: 게임에서 시작한 로그인이면 코드를 붙인 게임 주소를, 아니면 빈 값(평소대로 홈페이지로). */
    public Optional<String> afterSuccess(HttpServletRequest request, Authentication auth) {
        Optional<Map<String, String>> pending = take(request);
        if (pending.isEmpty()) {
            return Optional.empty();
        }
        Map<String, String> m = pending.get();
        Identity who = identityOf(auth);
        if (who == null || !who.provider().equals(m.get("provider"))) {
            return Optional.of(m.get("return") + "?error=fail&state=" + enc(m.get("state")));
        }
        String code = issue(who, m.get("state"));
        return Optional.of(m.get("return") + "?code=" + enc(code) + "&state=" + enc(m.get("state")));
    }

    /** 로그인 실패 뒤: 게임에서 시작한 로그인이면 게임으로 실패를 알린다. */
    public Optional<String> afterFailure(HttpServletRequest request) {
        return take(request).map(m -> m.get("return") + "?error=fail&state=" + enc(m.get("state")));
    }

    static Identity identityOf(Authentication auth) {
        if (!(auth instanceof OAuth2AuthenticationToken t)) {
            return null;
        }
        String provider = t.getAuthorizedClientRegistrationId();
        if (!validProvider(provider)) {
            return null;
        }
        Map<String, Object> attrs = t.getPrincipal().getAttributes();
        Object id = "kakao".equals(provider) ? attrs.get("id") : attrs.get("sub");
        if (id == null || id.toString().isBlank()) {
            return null;
        }
        return new Identity(provider, id.toString(), LoginIdentity.emailOf(auth), LoginIdentity.nameOf(auth));
    }

    String issue(Identity who, String state) {
        long t = now.getAsLong();
        codes.values().removeIf(i -> i.exp() < t);
        if (codes.size() >= MAX_CODES) {
            codes.clear(); // 비정상적으로 몰릴 때: 모두 버리고 다시 로그인하게 한다
        }
        byte[] b = new byte[32];
        random.nextBytes(b);
        String code = Base64.getUrlEncoder().withoutPadding().encodeToString(b);
        codes.put(code, new Issued(who, state, t + CODE_MS));
        return code;
    }

    /** 코드를 한 번만 "누구인지"로 바꿔 준다. 틀린 state·지난 코드·이미 쓴 코드는 빈 값. */
    public Optional<Identity> redeem(String code, String state) {
        if (code == null || state == null) {
            return Optional.empty();
        }
        Issued i = codes.remove(code);
        if (i == null || i.exp() < now.getAsLong() || !i.state().equals(state)) {
            return Optional.empty();
        }
        return Optional.of(i.who());
    }

    private static String enc(String s) {
        return URLEncoder.encode(s, StandardCharsets.UTF_8);
    }
}
