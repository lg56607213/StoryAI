package com.storyai.backend.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * 관리자 페이지(/admin) 전용 로그인. 계정은 환경변수 ADMIN_LOGIN_ID / ADMIN_LOGIN_PW 로만 정한다.
 * 둘 중 하나라도 비어 있으면 관리자 로그인은 닫혀 있다(아무도 관리자가 될 수 없다).
 * <p>성공하면 ROLE_ADMIN 을 가진 인증을 세션에 저장한다. 같은 곳에서 연달아 틀리면 잠시 막는다.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminAuthController {

    private static final int MAX_FAILS = 5;
    private static final long LOCK_MS = 10 * 60 * 1000L;

    private final HttpSessionSecurityContextRepository securityContextRepository;

    @Value("${storyai.auth.admin.username:}")
    private String adminUsername;
    @Value("${storyai.auth.admin.password:}")
    private String adminPassword;

    /** 주소별 [틀린 횟수, 마지막으로 틀린 시각]. */
    private final Map<String, long[]> fails = new ConcurrentHashMap<>();

    public boolean enabled() {
        return adminUsername != null && !adminUsername.isBlank()
                && adminPassword != null && !adminPassword.isBlank();
    }

    public record LoginRequest(String username, String password) {
    }

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody LoginRequest req,
                                                     HttpServletRequest request,
                                                     HttpServletResponse response) {
        if (!enabled()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("error", "관리자 계정이 아직 설정되지 않았습니다."));
        }
        String ip = clientIp(request);
        long now = System.currentTimeMillis();
        long[] f = fails.get(ip);
        if (f != null && now - f[1] > LOCK_MS) {
            fails.remove(ip);
            f = null;
        }
        if (f != null && f[0] >= MAX_FAILS) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("error", "여러 번 틀렸습니다. 10분 뒤에 다시 시도해 주세요."));
        }

        String u = req.username() == null ? "" : req.username().trim();
        String p = req.password() == null ? "" : req.password();
        boolean ok = same(adminUsername.trim(), u) & same(adminPassword, p);
        if (!ok) {
            fails.merge(ip, new long[]{1, now}, (a, b) -> new long[]{a[0] + 1, now});
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("error", "아이디 또는 비밀번호가 올바르지 않습니다."));
        }
        fails.remove(ip);

        // 앱 전역이 쓰는 인증 형태(OAuth2AuthenticationToken)로 만들되, 제공자는 "admin", 권한은 ROLE_ADMIN.
        Map<String, Object> attrs = Map.of("sub", "admin:" + u, "name", "관리자");
        List<SimpleGrantedAuthority> roles = List.of(new SimpleGrantedAuthority(AdminGuard.ROLE));
        OAuth2User principal = new DefaultOAuth2User(roles, attrs, "sub");
        OAuth2AuthenticationToken auth = new OAuth2AuthenticationToken(principal, roles, "admin");

        // 세션 고정 공격 방지: 로그인 전 세션은 버리고 새로 만든다.
        var old = request.getSession(false);
        if (old != null) {
            old.invalidate();
        }
        SecurityContext context = SecurityContextHolder.createEmptyContext();
        context.setAuthentication(auth);
        SecurityContextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);

        return ResponseEntity.ok(Map.of("authenticated", true, "isAdmin", true));
    }

    /** 길이·내용이 달라도 걸리는 시간이 같도록 해시끼리 비교한다. */
    private static boolean same(String a, String b) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] x = md.digest(a.getBytes(StandardCharsets.UTF_8));
            byte[] y = md.digest(b.getBytes(StandardCharsets.UTF_8));
            return MessageDigest.isEqual(x, y);
        } catch (Exception e) {
            return false;
        }
    }

    private static String clientIp(HttpServletRequest request) {
        String cf = request.getHeader("CF-Connecting-IP");
        if (cf != null && !cf.isBlank()) {
            return cf.trim();
        }
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
