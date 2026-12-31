package com.storyai.backend.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;

/**
 * 게임(game.todayhero.co.kr)의 회원·캐릭터 집계를 읽어 온다. 게임은 별도 서버(Cloudflare Worker + D1)라
 * 서버끼리 비밀 값(GAME_ADMIN_TOKEN = 게임 쪽 ADMIN_TOKEN)으로 /api/admin/summary 를 부른다.
 */
@Slf4j
@Component
public class GameAdminClient {

    private final String baseUrl;
    private final String token;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public GameAdminClient(@Value("${storyai.game.base-url:https://game.todayhero.co.kr}") String baseUrl,
                           @Value("${storyai.game.admin-token:}") String token,
                           ObjectMapper mapper) {
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.token = token == null ? "" : token.trim();
        this.mapper = mapper;
    }

    public boolean isConfigured() {
        return !token.isBlank();
    }

    /** 집계 JSON. 설정이 없거나 게임 서버가 대답하지 않으면 예외. */
    public JsonNode summary() {
        return get("/api/admin/summary");
    }

    /** 회원별 마지막 접속·결제 합계와 접속 기록('히어로 탐험대' 탭). 실패는 summary 와 같다. */
    public JsonNode members() {
        return get("/api/admin/members");
    }

    private JsonNode get(String path) {
        if (!isConfigured()) {
            throw new IllegalStateException("게임 서버 연결 값(GAME_ADMIN_TOKEN)이 설정되지 않았습니다.");
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + path))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", "Bearer " + token)
                    .GET().build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            if (res.statusCode() != 200) {
                throw new IllegalStateException("게임 서버 응답 " + res.statusCode());
            }
            return mapper.readTree(res.body());
        } catch (IllegalStateException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("게임 서버 호출이 중단되었습니다.");
        } catch (Exception e) {
            log.warn("게임 집계 호출 실패 {}: {}", path, e.getMessage());
            throw new IllegalStateException("게임 서버에 연결하지 못했습니다.");
        }
    }

    /** 결제가 끝난 주문에 별·이용권을 주라고 게임 서버에 알린다. 같은 주문은 몇 번을 보내도 한 번만 준다. */
    public JsonNode grant(String orderNo, int amount) {
        return post("/api/admin/pay/grant", mapper.createObjectNode().put("order", orderNo).put("amount", amount));
    }

    /** 지금 환불하면 돌려줄 금액·회수할 별을 게임 서버에 묻는다(쓰고 남은 충전 별, 이용권 사용 여부를 그쪽이 안다). */
    public JsonNode refundQuote(String orderNo) {
        return post("/api/admin/pay/quote", mapper.createObjectNode().put("order", orderNo));
    }

    /** 카드 취소가 끝난 환불을 게임 서버 장부에 적는다. 같은 주문은 한 번만 적힌다. */
    public JsonNode refund(String orderNo, int won, int stars) {
        return post("/api/admin/pay/refund",
                mapper.createObjectNode().put("order", orderNo).put("won", won).put("stars", stars));
    }

    /** 서버끼리 쓰는 비밀 값이 맞는지(시간이 새지 않게 해시끼리 비교). 값을 넣지 않았으면 누구도 맞지 않는다. */
    /** 친구 우편 신고 처리: op = done(확인) | mute(보낸 계정의 친구 우편을 끈다) */
    public JsonNode mailReport(long id, String op) {
        return post("/api/admin/mail/report", mapper.createObjectNode().put("id", id).put("op", op));
    }

    public boolean tokenMatches(String bearer) {
        if (!isConfigured() || bearer == null) {
            return false;
        }
        try {
            java.security.MessageDigest md = java.security.MessageDigest.getInstance("SHA-256");
            byte[] x = md.digest(token.getBytes(StandardCharsets.UTF_8));
            byte[] y = md.digest(bearer.trim().getBytes(StandardCharsets.UTF_8));
            return java.security.MessageDigest.isEqual(x, y);
        } catch (Exception e) {
            return false;
        }
    }

    private JsonNode post(String path, JsonNode body) {
        if (!isConfigured()) {
            throw new IllegalStateException("게임 서버 연결 값(GAME_ADMIN_TOKEN)이 설정되지 않았습니다.");
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + path))
                    .timeout(Duration.ofSeconds(15))
                    .header("Authorization", "Bearer " + token)
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body), StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
            JsonNode json = null;
            try {
                json = mapper.readTree(res.body());
            } catch (Exception ignore) {
                // 본문이 JSON 이 아니면 상태 코드만 본다
            }
            if (res.statusCode() != 200 || json == null) {
                String why = json == null ? "" : json.path("message").asText("");
                throw new IllegalStateException("게임 서버 응답 " + res.statusCode() + (why.isBlank() ? "" : " · " + why));
            }
            return json;
        } catch (IllegalStateException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("게임 서버 호출이 중단되었습니다.");
        } catch (Exception e) {
            log.warn("게임 서버 호출 실패 {}: {}", path, e.getMessage());
            throw new IllegalStateException("게임 서버에 연결하지 못했습니다.");
        }
    }
}
