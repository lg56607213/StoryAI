package com.storyai.backend.identity;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.client.authentication.OAuth2AuthenticationToken;
import org.springframework.security.oauth2.core.user.DefaultOAuth2User;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 본인인증: 통과, 같은 사람의 두 번째 계정, 만 14세 미만, 값이 없을 때, 스위치가 꺼졌을 때. 포트원은 흉내 낸다. */
class IdentityServiceTest {

    private final ObjectMapper om = new ObjectMapper();
    private final List<IdentityRecord> rows = new ArrayList<>();
    private PortOneApi portOne;
    private IdentityRecordRepository repo;

    @BeforeEach
    void setUp() {
        portOne = mock(PortOneApi.class);
        repo = mock(IdentityRecordRepository.class);
        when(repo.save(any())).thenAnswer(inv -> {
            IdentityRecord r = inv.getArgument(0);
            if (!rows.contains(r)) {
                rows.add(r);
            }
            return r;
        });
        when(repo.findByServiceAndCiHash(anyString(), anyString())).thenAnswer(inv -> rows.stream()
                .filter(r -> r.getService().equals(inv.getArgument(0)) && r.getCiHash().equals(inv.getArgument(1))).findFirst());
        when(repo.findByServiceAndAccountKey(anyString(), anyString())).thenAnswer(inv -> rows.stream()
                .filter(r -> r.getService().equals(inv.getArgument(0)) && r.getAccountKey().equals(inv.getArgument(1))).findFirst());
    }

    private IdentityService service(boolean required, boolean keys) {
        return new IdentityService(portOne, repo, required, keys ? "imp00000000" : "", keys ? "key" : "", keys ? "secret" : "",
                "pepper", () -> LocalDate.of(2026, 12, 5));
    }

    private void person(String impUid, String ci, String birthday) {
        ObjectNode n = om.createObjectNode();
        n.put("certified", true).put("name", "홍길동").put("birthday", birthday).put("unique_key", ci).put("unique_in_site", "di");
        when(portOne.certification(impUid)).thenReturn(n);
    }

    @Test
    void 인증하면_가린_값만_남는다() {
        person("imp_1", "CI-AAA", "1988-03-01");
        IdentityService s = service(true, true);
        IdentityService.Result r = s.verify(IdentityService.GAME, "mom1234", "imp_1");
        assertThat(r.adult()).isTrue();
        assertThat(r.birthYear()).isEqualTo(1988);
        assertThat(rows).hasSize(1);
        IdentityRecord rec = rows.get(0);
        assertThat(rec.getCiHash()).hasSize(64).doesNotContain("CI-AAA").isEqualTo(s.hash("CI-AAA"));
        assertThat(rec.getAccountKey()).isEqualTo("mom1234");
        // 같은 계정이 다시 인증해도 줄이 늘지 않는다
        s.verify(IdentityService.GAME, "mom1234", "imp_1");
        assertThat(rows).hasSize(1);
    }

    @Test
    void 같은_사람은_서비스마다_한_계정만() {
        person("imp_1", "CI-AAA", "1988-03-01");
        IdentityService s = service(true, true);
        s.verify(IdentityService.GAME, "mom1234", "imp_1");
        assertThatThrownBy(() -> s.verify(IdentityService.GAME, "other99", "imp_1"))
                .isInstanceOfSatisfying(IdentityException.class, e -> {
                    assertThat(e.reason()).isEqualTo(IdentityException.Reason.DUPLICATE);
                    assertThat(e.existingAccount()).isEqualTo("mom1234");
                });
        // 홈페이지는 다른 서비스라 같은 사람이 따로 인증할 수 있다
        s.verify(IdentityService.SITE, "parent@example.com", "imp_1");
        assertThat(rows).hasSize(2);
    }

    @Test
    void 만_14세_미만은_받지_않고_아무것도_남기지_않는다() {
        person("imp_kid", "CI-KID", "2012-12-06"); // 2026-12-05 기준 만 13세
        IdentityService s = service(true, true);
        assertThatThrownBy(() -> s.verify(IdentityService.GAME, "kid0001", "imp_kid"))
                .isInstanceOfSatisfying(IdentityException.class, e -> assertThat(e.reason()).isEqualTo(IdentityException.Reason.UNDER14));
        assertThat(rows).isEmpty();
        person("imp_14", "CI-14", "2012-12-05"); // 오늘 만 14세가 됐다
        assertThat(s.verify(IdentityService.GAME, "teen001", "imp_14").adult()).isFalse();
    }

    @Test
    void 인증이_끝나지_않았거나_포트원이_실패하면_받지_않는다() {
        IdentityService s = service(true, true);
        ObjectNode n = om.createObjectNode();
        n.put("certified", false).put("birthday", "1988-03-01").put("unique_key", "CI");
        when(portOne.certification("imp_no")).thenReturn(n);
        when(portOne.certification("imp_err")).thenThrow(new IllegalStateException("boom"));
        for (String uid : List.of("imp_no", "imp_err")) {
            assertThatThrownBy(() -> s.verify(IdentityService.GAME, "mom1234", uid))
                    .isInstanceOfSatisfying(IdentityException.class, e -> assertThat(e.reason()).isEqualTo(IdentityException.Reason.FAILED));
        }
        assertThat(rows).isEmpty();
    }

    @Test
    void 값이_없거나_스위치가_꺼져_있으면_준비_중이고_포트원을_부르지_않는다() {
        for (IdentityService s : List.of(service(true, false), service(false, true), service(false, false))) {
            assertThatThrownBy(() -> s.verify(IdentityService.GAME, "mom1234", "imp_1"))
                    .isInstanceOfSatisfying(IdentityException.class, e -> assertThat(e.reason()).isEqualTo(IdentityException.Reason.OFF));
        }
        verify(portOne, never()).certification(anyString());
        assertThat(service(true, false).config()).containsEntry("required", true).containsEntry("configured", false).containsEntry("impCode", null);
        assertThat(service(false, true).config()).containsEntry("required", false).containsEntry("impCode", null);
        assertThat(service(true, true).config()).containsEntry("impCode", "imp00000000");
    }

    @Test
    void 스위치가_꺼져_있으면_홈페이지_결제를_막지_않는다() {
        var roles = List.of(new SimpleGrantedAuthority("ROLE_USER"));
        var auth = new OAuth2AuthenticationToken(new DefaultOAuth2User(roles, Map.of("sub", "1", "email", "parent@example.com"), "sub"), roles, "google");
        assertThat(service(false, true).siteMustVerify(auth)).isFalse();
        verify(repo, never()).findByServiceAndAccountKey(anyString(), anyString());
        assertThat(service(true, true).siteMustVerify(null)).isFalse(); // 로그인하지 않은 사람은 예전 그대로
        assertThat(service(true, true).siteMustVerify(auth)).isTrue();
        person("imp_1", "CI-AAA", "1988-03-01");
        IdentityService on = service(true, true);
        on.verify(IdentityService.SITE, "parent@example.com", "imp_1");
        assertThat(on.siteMustVerify(auth)).isFalse();
    }

    @Test
    void 계정_이름_가리기() {
        assertThat(IdentityService.mask("parent@example.com")).isEqualTo("pa***@example.com");
        assertThat(IdentityService.mask("mom1234")).isEqualTo("mo***");
        assertThat(IdentityService.mask("kakao:123456789")).isEqualTo("kakao:12***");
        assertThat(IdentityService.mask(null)).isEmpty();
        assertThat(Optional.ofNullable(IdentityService.mask("a"))).contains("a***");
    }
}
