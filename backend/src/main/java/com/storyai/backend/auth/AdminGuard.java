package com.storyai.backend.auth;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.server.ResponseStatusException;

/**
 * 관리자 접근 제어. 관리자 페이지(/admin)에서 관리자 아이디·비밀번호로 로그인한 세션만 관리자다
 * ({@link AdminAuthController} 가 ROLE_ADMIN 을 준다). 구글·카카오·테스트 로그인은 어떤 계정이든 관리자가 아니다.
 */
@Component
public class AdminGuard {

    public static final String ROLE = "ROLE_ADMIN";

    public boolean isAdmin(Authentication auth) {
        return auth != null && auth.isAuthenticated()
                && auth.getAuthorities().stream().anyMatch(a -> ROLE.equals(a.getAuthority()));
    }

    /** 관리자가 아니면 403. */
    public void require(Authentication auth) {
        if (!isAdmin(auth)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "관리자만 접근할 수 있습니다.");
        }
    }
}
