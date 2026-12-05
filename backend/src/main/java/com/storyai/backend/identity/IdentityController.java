package com.storyai.backend.identity;

import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.auth.LoginIdentity;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 본인인증 주소.
 * - GET  /api/identity/config        : 스위치·준비 상태·가맹점 식별코드. 누구나 볼 수 있다.
 * - GET  /api/identity/status        : 홈페이지에 로그인한 사람이 인증했는지.
 * - POST /api/identity/verify        : 홈페이지에 로그인한 사람의 인증 확인 {impUid}.
 * - POST /api/game/identity/verify   : 게임 서버만 부른다(비밀 값) {login, impUid}. 값이 틀리면 404.
 */
@RestController
@RequiredArgsConstructor
public class IdentityController {

    private final IdentityService identity;
    private final GameAdminClient gameAdminClient;

    public record VerifyRequest(String impUid, String login) {
    }

    @GetMapping("/api/identity/config")
    public Map<String, Object> config() {
        return identity.config();
    }

    @GetMapping("/api/identity/status")
    public Map<String, Object> status(Authentication auth) {
        Map<String, Object> m = new LinkedHashMap<>(identity.config());
        String key = LoginIdentity.identityOf(auth);
        m.put("verified", key != null && identity.find(IdentityService.SITE, key).isPresent());
        return m;
    }

    @PostMapping("/api/identity/verify")
    public ResponseEntity<Map<String, Object>> verify(@RequestBody(required = false) VerifyRequest req, Authentication auth) {
        String key = LoginIdentity.identityOf(auth);
        if (key == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "login", "message", "로그인이 필요합니다."));
        }
        return run(IdentityService.SITE, key, req);
    }

    @PostMapping("/api/game/identity/verify")
    public ResponseEntity<Map<String, Object>> verifyGame(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody(required = false) VerifyRequest req) {
        String bearer = authorization == null ? null : authorization.replaceFirst("(?i)^Bearer\\s+", "");
        if (!gameAdminClient.tokenMatches(bearer)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        return run(IdentityService.GAME, req == null ? null : req.login(), req);
    }

    private ResponseEntity<Map<String, Object>> run(String service, String account, VerifyRequest req) {
        try {
            IdentityService.Result r = identity.verify(service, account, req == null ? null : req.impUid());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("ok", true);
            m.put("adult", r.adult());
            m.put("birthYear", r.birthYear());
            return ResponseEntity.ok(m);
        } catch (IdentityException e) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("message", e.getMessage());
            switch (e.reason()) {
                case OFF -> {
                    m.put("error", "off");
                    return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(m);
                }
                case UNDER14 -> {
                    m.put("error", "under14");
                    return ResponseEntity.status(HttpStatus.FORBIDDEN).body(m);
                }
                case DUPLICATE -> {
                    m.put("error", "duplicate");
                    // 게임 서버에는 계정 아이디를 그대로 준다(게임이 자기 표시 이름으로 바꿔 가린다). 홈페이지에는 가린 값만.
                    m.put("existing", IdentityService.GAME.equals(service) ? e.existingAccount() : IdentityService.mask(e.existingAccount()));
                    return ResponseEntity.status(HttpStatus.CONFLICT).body(m);
                }
                default -> {
                    m.put("error", "failed");
                    return ResponseEntity.badRequest().body(m);
                }
            }
        }
    }
}
