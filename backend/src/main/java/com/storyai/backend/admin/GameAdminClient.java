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
        if (!isConfigured()) {
            throw new IllegalStateException("게임 서버 연결 값(GAME_ADMIN_TOKEN)이 설정되지 않았습니다.");
        }
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(baseUrl + "/api/admin/summary"))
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
            log.warn("게임 집계 호출 실패: {}", e.getMessage());
            throw new IllegalStateException("게임 서버에 연결하지 못했습니다.");
        }
    }
}
