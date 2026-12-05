package com.storyai.backend.auth;

import com.storyai.backend.admin.GameAdminClient;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 간편가입 주소.
 * - GET  /api/auth/providers       : 어떤 간편 로그인이 켜져 있는지(구글·카카오). 누구나 볼 수 있다.
 * - GET  /api/game/login/start     : 게임에서 시작하는 간편 로그인(브라우저가 온다).
 * - POST /api/game/login/exchange  : 게임 서버만 부른다(서버끼리 쓰는 비밀 값). 값이 틀리면 없는 주소처럼 404.
 */
@RestController
@RequiredArgsConstructor
public class GameLoginController {

    private final ObjectProvider<ClientRegistrationRepository> clientRegistrations;
    private final GameLoginService gameLogin;
    private final GameAdminClient gameAdminClient;

    boolean enabled(String provider) {
        ClientRegistrationRepository repo = clientRegistrations.getIfAvailable();
        try {
            return repo != null && repo.findByRegistrationId(provider) != null;
        } catch (Exception e) {
            return false;
        }
    }

    @GetMapping("/api/auth/providers")
    public Map<String, Object> providers() {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("google", enabled("google"));
        m.put("kakao", enabled("kakao"));
        return m;
    }

    @GetMapping("/api/game/login/start")
    public void start(@RequestParam(name = "provider", required = false) String provider,
                      @RequestParam(name = "state", required = false) String state,
                      @RequestParam(name = "return", required = false) String returnUrl,
                      HttpServletRequest request, HttpServletResponse response) throws IOException {
        String target = returnUrl == null || returnUrl.isBlank() ? gameLogin.defaultReturn() : returnUrl;
        if (!GameLoginService.validProvider(provider) || !GameLoginService.validState(state)
                || !gameLogin.allowedReturn(target)) {
            response.sendError(HttpStatus.BAD_REQUEST.value());
            return;
        }
        if (!enabled(provider)) {
            response.sendRedirect(target + "?error=off&state=" + state);
            return;
        }
        gameLogin.remember(request.getSession(true), provider, state, target);
        response.sendRedirect("/oauth2/authorization/" + provider);
    }

    public record ExchangeRequest(String code, String state) {
    }

    @PostMapping("/api/game/login/exchange")
    public ResponseEntity<Map<String, Object>> exchange(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) ExchangeRequest req) {
        String bearer = authorization == null ? null : authorization.replaceFirst("(?i)^Bearer\\s+", "");
        if (!gameAdminClient.tokenMatches(bearer)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        if (req == null) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad"));
        }
        return gameLogin.redeem(req.code(), req.state())
                .map(who -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("provider", who.provider());
                    m.put("subject", who.subject());
                    m.put("email", who.email());
                    m.put("name", who.name());
                    return ResponseEntity.ok(m);
                })
                .orElseGet(() -> ResponseEntity.status(HttpStatus.GONE).body(Map.of("error", "expired")));
    }
}
