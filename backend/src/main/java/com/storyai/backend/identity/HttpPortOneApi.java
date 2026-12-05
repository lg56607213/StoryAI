package com.storyai.backend.identity;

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
import java.util.Map;

/**
 * 포트원 V1 REST: ① POST /users/getToken {imp_key, imp_secret} → response.access_token
 * ② GET /certifications/{imp_uid} (Authorization: 토큰) → response{name, birthday, unique_key, unique_in_site, certified…}
 *
 * 실제 키가 없어 진짜 서버로는 한 번도 불러 보지 못했다. 키가 생기면 한 번 인증해 보고 필드 이름을 문서·응답과 맞춰 볼 것.
 * 응답 내용(이름·생일·CI)은 로그에 남기지 않는다.
 */
@Slf4j
@Component
public class HttpPortOneApi implements PortOneApi {

    private final String base;
    private final String key;
    private final String secret;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public HttpPortOneApi(@Value("${storyai.identity.portone.api-base:https://api.iamport.kr}") String base,
                          @Value("${storyai.identity.portone.api-key:}") String key,
                          @Value("${storyai.identity.portone.api-secret:}") String secret,
                          ObjectMapper mapper) {
        this.base = base.replaceAll("/+$", "");
        this.key = key == null ? "" : key.trim();
        this.secret = secret == null ? "" : secret.trim();
        this.mapper = mapper;
    }

    @Override
    public JsonNode certification(String impUid) {
        if (impUid == null || !impUid.matches("^[A-Za-z0-9_-]{4,80}$")) {
            throw new IllegalStateException("인증 번호 형식이 올바르지 않습니다.");
        }
        try {
            String body = mapper.writeValueAsString(Map.of("imp_key", key, "imp_secret", secret));
            JsonNode token = send(HttpRequest.newBuilder().uri(URI.create(base + "/users/getToken"))
                    .timeout(Duration.ofSeconds(10))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8)).build());
            String access = token.path("access_token").asText("");
            if (access.isBlank()) {
                throw new IllegalStateException("본인인증 서버 토큰을 받지 못했습니다.");
            }
            return send(HttpRequest.newBuilder().uri(URI.create(base + "/certifications/" + impUid))
                    .timeout(Duration.ofSeconds(10))
                    .header("Authorization", access)
                    .GET().build());
        } catch (IllegalStateException e) {
            throw e;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("본인인증 확인이 중단되었습니다.");
        } catch (Exception e) {
            log.warn("포트원 호출 실패: {}", e.getClass().getSimpleName());
            throw new IllegalStateException("본인인증 서버에 연결하지 못했습니다.");
        }
    }

    /** {code:0, message, response:{…}} 에서 response 를 꺼낸다. */
    private JsonNode send(HttpRequest req) throws Exception {
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));
        JsonNode root = mapper.readTree(res.body());
        if (res.statusCode() != 200 || root.path("code").asInt(-1) != 0 || !root.path("response").isObject()) {
            log.warn("포트원 응답 오류: status={}, code={}", res.statusCode(), root.path("code").asText(""));
            throw new IllegalStateException("본인인증 확인에 실패했습니다.");
        }
        return root.path("response");
    }
}
