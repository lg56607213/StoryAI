package com.storyai.backend.game;

import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.notify.ResendMailer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;
import java.util.regex.Pattern;

/**
 * 게임의 보호자 기록 이메일.
 * - POST /api/game/report-mail : 게임 서버(Cloudflare Worker)만 부른다(서버끼리 쓰는 비밀 값). 값이 틀리면 없는 주소처럼 404.
 *   게임 서버가 받는 사람·제목·HTML·글을 만들어 보내고, 여기서는 Resend 로 발송만 한다.
 */
@Slf4j
@RestController
@RequiredArgsConstructor
public class GameReportController {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@<>\"']{1,64}@[^\\s@<>\"']{1,120}\\.[a-zA-Z]{2,}$");
    private static final int MAX_HTML = 400 * 1024;

    private final GameAdminClient gameAdminClient;
    private final ResendMailer mailer;

    /** 수신거부 주소: 게임 주소의 https 링크만 받는다(헤더에 그대로 들어가므로 꺾쇠·따옴표·공백은 막는다). */
    private static final Pattern UNSUB = Pattern.compile("^https://[a-z0-9.-]+(:[0-9]+)?/[^\\s<>\"']{1,400}$");

    /** unsubscribe: 원클릭 수신거부 주소(선택). 있으면 List-Unsubscribe 헤더를 붙인다. */
    public record MailRequest(String to, String subject, String html, String text, String unsubscribe) {
    }

    @PostMapping("/api/game/report-mail")
    public ResponseEntity<Map<String, Object>> mail(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody MailRequest req) {
        String bearer = authorization == null ? null : authorization.replaceFirst("(?i)^Bearer\s+", "");
        if (!gameAdminClient.tokenMatches(bearer)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        if (req == null || req.to() == null || !EMAIL.matcher(req.to().trim()).matches()) {
            return ResponseEntity.badRequest().body(Map.of("sent", false, "message", "이메일 주소가 맞지 않아요."));
        }
        if (req.html() == null || req.html().isBlank() || req.html().length() > MAX_HTML) {
            return ResponseEntity.badRequest().body(Map.of("sent", false, "message", "보낼 기록이 없어요."));
        }
        if (!mailer.isConfigured()) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("sent", false, "message", "이메일 보내기가 아직 준비되지 않았어요."));
        }
        String subject = req.subject() == null || req.subject().isBlank() ? "[히어로 탐험대] 아이의 모험 기록" : req.subject().trim();
        try {
            String unsub = req.unsubscribe() != null && UNSUB.matcher(req.unsubscribe().trim()).matches() ? req.unsubscribe().trim() : null;
            mailer.sendHtml(req.to().trim(), subject, req.html(), req.text(), unsub);
            return ResponseEntity.ok(Map.of("sent", true));
        } catch (Exception e) {
            log.warn("게임 기록 이메일 실패: {}", e.getMessage());
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("sent", false, "message", "이메일을 보내지 못했어요. 잠시 뒤에 다시 해 주세요."));
        }
    }
}
