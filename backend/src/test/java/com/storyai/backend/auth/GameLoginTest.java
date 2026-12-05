package com.storyai.backend.auth;

import com.storyai.backend.admin.GameAdminClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.client.registration.ClientRegistration;
import org.springframework.security.oauth2.client.registration.ClientRegistrationRepository;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** 게임 간편가입: 시작 → 로그인 뒤 돌아가기 → 코드 바꾸기. 구글 자체는 흉내 낸다. */
class GameLoginTest {

    private static final String STATE = "abcdefghijklmnop0123";
    private static final String CALLBACK = "https://game.todayhero.co.kr/api/social/callback";
    private final AtomicLong clock = new AtomicLong(1_000_000L);
    private GameLoginService service;
    private GameLoginController controller;
    private GameAdminClient game;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        service = new GameLoginService("https://game.todayhero.co.kr/", "", clock::get);
        game = mock(GameAdminClient.class);
        when(game.tokenMatches("good")).thenReturn(true);
        ClientRegistrationRepository repo = mock(ClientRegistrationRepository.class);
        when(repo.findByRegistrationId("google")).thenReturn(mock(ClientRegistration.class));
        ObjectProvider<ClientRegistrationRepository> provider = mock(ObjectProvider.class);
        when(provider.getIfAvailable()).thenReturn(repo);
        controller = new GameLoginController(provider, service, game);
    }

    private static OAuth2AuthenticationToken google(String sub) {
        var roles = List.of(new SimpleGrantedAuthority("ROLE_USER"));
        var user = new DefaultOAuth2User(roles, Map.of("sub", sub, "email", "parent@example.com", "name", "보호자"), "sub");
        return new OAuth2AuthenticationToken(user, roles, "google");
    }

    private MockHttpServletRequest started() throws Exception {
        MockHttpServletRequest req = new MockHttpServletRequest();
        MockHttpServletResponse res = new MockHttpServletResponse();
        controller.start("google", STATE, null, req, res);
        assertThat(res.getRedirectedUrl()).isEqualTo("/oauth2/authorization/google");
        return req;
    }

    private static String param(String url, String name) {
        for (String kv : url.substring(url.indexOf('?') + 1).split("&")) {
            if (kv.startsWith(name + "=")) {
                return kv.substring(name.length() + 1);
            }
        }
        return null;
    }

    @Test
    void 시작하고_로그인하면_코드를_들고_게임으로_돌아가고_코드는_한_번만_바뀐다() throws Exception {
        MockHttpServletRequest req = started();
        String back = service.afterSuccess(req, google("sub-1")).orElseThrow();
        assertThat(back).startsWith(CALLBACK + "?code=");
        assertThat(param(back, "state")).isEqualTo(STATE);
        String code = param(back, "code");

        ResponseEntity<Map<String, Object>> ok = controller.exchange("Bearer good", new GameLoginController.ExchangeRequest(code, STATE));
        assertThat(ok.getStatusCode().value()).isEqualTo(200);
        assertThat(ok.getBody()).containsEntry("provider", "google").containsEntry("subject", "sub-1");

        // 같은 코드를 다시 내면 받지 않는다
        assertThat(controller.exchange("Bearer good", new GameLoginController.ExchangeRequest(code, STATE)).getStatusCode().value()).isEqualTo(410);
        // 한 번 돌아간 뒤에는 세션에 남은 것이 없어 다음 로그인은 홈페이지로 간다
        assertThat(service.afterSuccess(req, google("sub-1"))).isEmpty();
    }

    @Test
    void 평소_홈페이지_로그인은_그대로다() {
        MockHttpServletRequest req = new MockHttpServletRequest();
        assertThat(service.afterSuccess(req, google("sub-1"))).isEmpty();
        req.getSession(true);
        assertThat(service.afterSuccess(req, google("sub-1"))).isEmpty();
        assertThat(service.afterFailure(req)).isEmpty();
    }

    @Test
    void 지난_코드와_다른_state_는_받지_않는다() throws Exception {
        String code = param(service.afterSuccess(started(), google("sub-2")).orElseThrow(), "code");
        assertThat(service.redeem(code, "zzzzzzzzzzzzzzzzzzzz")).isEmpty(); // 다른 state — 그리고 코드는 이미 버려졌다
        assertThat(service.redeem(code, STATE)).isEmpty();

        String late = param(service.afterSuccess(started(), google("sub-2")).orElseThrow(), "code");
        clock.addAndGet(GameLoginService.CODE_MS + 1);
        assertThat(service.redeem(late, STATE)).isEmpty();
    }

    @Test
    void 비밀_값이_틀리면_없는_주소처럼_답한다() throws Exception {
        String code = param(service.afterSuccess(started(), google("sub-3")).orElseThrow(), "code");
        when(game.tokenMatches(anyString())).thenReturn(false);
        assertThat(controller.exchange("Bearer bad", new GameLoginController.ExchangeRequest(code, STATE)).getStatusCode().value()).isEqualTo(404);
        assertThat(controller.exchange(null, new GameLoginController.ExchangeRequest(code, STATE)).getStatusCode().value()).isEqualTo(404);
        // 틀린 값으로는 코드가 소모되지 않는다
        assertThat(service.redeem(code, STATE)).isPresent();
    }

    @Test
    void 게임이_아닌_주소로는_돌려보내지_않는다() throws Exception {
        for (String bad : List.of("https://evil.example/api/social/callback", "https://game.todayhero.co.kr.evil.example/api/social/callback",
                "https://game.todayhero.co.kr/other", "https://game.todayhero.co.kr/api/social/callback?next=https://evil.example",
                "//evil.example/api/social/callback", "https://user@game.todayhero.co.kr/api/social/callback", "javascript:alert(1)")) {
            MockHttpServletRequest req = new MockHttpServletRequest();
            MockHttpServletResponse res = new MockHttpServletResponse();
            controller.start("google", STATE, bad, req, res);
            assertThat(res.getStatus()).as(bad).isEqualTo(400);
            assertThat(req.getSession(false)).as(bad).isNull();
        }
        MockHttpServletResponse res = new MockHttpServletResponse();
        controller.start("google", STATE, CALLBACK, new MockHttpServletRequest(), res);
        assertThat(res.getRedirectedUrl()).isEqualTo("/oauth2/authorization/google");
    }

    @Test
    void 잘못된_제공자와_state_는_시작하지_않고_꺼진_제공자는_게임으로_알린다() throws Exception {
        MockHttpServletResponse res = new MockHttpServletResponse();
        controller.start("naver", STATE, null, new MockHttpServletRequest(), res);
        assertThat(res.getStatus()).isEqualTo(400);
        res = new MockHttpServletResponse();
        controller.start("google", "short", null, new MockHttpServletRequest(), res);
        assertThat(res.getStatus()).isEqualTo(400);
        res = new MockHttpServletResponse();
        controller.start("kakao", STATE, null, new MockHttpServletRequest(), res); // 카카오 키가 없다
        assertThat(res.getRedirectedUrl()).isEqualTo(CALLBACK + "?error=off&state=" + STATE);
        assertThat(controller.providers()).containsEntry("google", true).containsEntry("kakao", false);
    }

    @Test
    void 오래_걸린_로그인과_실패한_로그인() throws Exception {
        MockHttpServletRequest slow = started();
        clock.addAndGet(GameLoginService.PENDING_MS + 1);
        assertThat(service.afterSuccess(slow, google("sub-4"))).isEmpty(); // 너무 늦으면 평소대로 홈페이지로

        Optional<String> failed = service.afterFailure(started());
        assertThat(failed).contains(CALLBACK + "?error=fail&state=" + STATE);
    }
}
