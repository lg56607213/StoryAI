package com.storyai.backend.payment;

import com.storyai.backend.auth.AdminGuard;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.web.server.ResponseStatusException;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

class PaymentCancelGuardTest {

    @Test
    void onlyAdminCancels() {
        PaymentService service = mock(PaymentService.class);
        PaymentController c = new PaymentController(service, null, new AdminGuard(), null);
        assertThatThrownBy(() -> c.cancel(1L, null, null)).isInstanceOf(ResponseStatusException.class);
        verify(service, never()).cancel(any(), any(), any());
        c.cancel(1L, null, new UsernamePasswordAuthenticationToken("a", "", AuthorityUtils.createAuthorityList(AdminGuard.ROLE)));
        verify(service).cancel(1L, null, null);
    }
}
