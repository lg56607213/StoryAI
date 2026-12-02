package com.storyai.backend.auth;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.test.util.ReflectionTestUtils;

import static org.assertj.core.api.Assertions.assertThat;

/** 관리자는 관리자 페이지에서 로그인한 세션뿐이다(구글 계정 등은 누구도 관리자가 아니다). */
class AdminGuardTest {

    private final AdminGuard guard = new AdminGuard();

    private AdminAuthController controller(String id, String pw) {
        AdminAuthController c = new AdminAuthController(new HttpSessionSecurityContextRepository());
        ReflectionTestUtils.setField(c, "adminUsername", id);
        ReflectionTestUtils.setField(c, "adminPassword", pw);
        return c;
    }

    @Test
    void onlyAdminRoleIsAdmin() {
        assertThat(guard.isAdmin(null)).isFalse();
        assertThat(guard.isAdmin(new TestingAuthenticationToken("lg@gmail.com", "x", "ROLE_USER"))).isFalse();
        assertThat(guard.isAdmin(new TestingAuthenticationToken("admin", "x", "ROLE_ADMIN"))).isTrue();
    }

    @Test
    void loginIsClosedUntilConfigured() {
        var res = controller("", "").login(new AdminAuthController.LoginRequest("admin", "pw"),
                new MockHttpServletRequest(), new MockHttpServletResponse());
        assertThat(res.getStatusCode().value()).isEqualTo(403);
    }

    @Test
    void rightPasswordGivesAdminSessionAndWrongOnesLockOut() {
        AdminAuthController c = controller("boss", "s3cret!");
        MockHttpServletRequest ok = new MockHttpServletRequest();
        ok.setRemoteAddr("10.0.0.1");
        assertThat(c.login(new AdminAuthController.LoginRequest("boss", "s3cret!"), ok, new MockHttpServletResponse())
                .getStatusCode().value()).isEqualTo(200);
        Object ctx = ok.getSession().getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY);
        Authentication auth = ((org.springframework.security.core.context.SecurityContext) ctx).getAuthentication();
        assertThat(guard.isAdmin(auth)).isTrue();

        MockHttpServletRequest bad = new MockHttpServletRequest();
        bad.setRemoteAddr("10.0.0.2");
        for (int i = 0; i < 5; i++) {
            assertThat(c.login(new AdminAuthController.LoginRequest("boss", "nope"), bad, new MockHttpServletResponse())
                    .getStatusCode().value()).isEqualTo(401);
        }
        // 다섯 번 틀린 뒤에는 맞는 비밀번호도 잠시 받지 않는다.
        assertThat(c.login(new AdminAuthController.LoginRequest("boss", "s3cret!"), bad, new MockHttpServletResponse())
                .getStatusCode().value()).isEqualTo(429);
    }
}
