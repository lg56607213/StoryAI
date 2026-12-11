package com.storyai.backend.account;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

/**
 * 회원 탈퇴 API.
 * DELETE /api/me/account  {"confirm":"탈퇴"} — 로그인한 본인만. 확인 글자가 맞아야 지운다(실수·다른 사이트의 요청 방지).
 * 지운 뒤 로그인 세션도 끝낸다.
 */
@RestController
@RequiredArgsConstructor
public class AccountController {

    static final String CONFIRM_WORD = "탈퇴";

    private final AccountDeletionService service;

    public record DeleteRequest(String confirm) {
    }

    @DeleteMapping("/api/me/account")
    public AccountDeletionService.Result delete(@RequestBody(required = false) DeleteRequest req,
                                                Authentication auth, HttpServletRequest request) {
        if (req == null || !CONFIRM_WORD.equals(req.confirm() == null ? null : req.confirm().trim())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "확인란에 '" + CONFIRM_WORD + "'라고 적어 주세요.");
        }
        AccountDeletionService.Result result = service.delete(auth);
        SecurityContextHolder.clearContext();
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        return result;
    }
}
