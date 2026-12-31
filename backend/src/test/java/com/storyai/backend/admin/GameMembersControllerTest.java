package com.storyai.backend.admin;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.authority.AuthorityUtils;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

/** 관리자 '히어로 탐험대' 탭: 관리자만 보기, 결제 합계(환불 빼기), 게임 서버가 멈췄을 때. */
class GameMembersControllerTest {

    private static final Authentication ADMIN = new UsernamePasswordAuthenticationToken("a", "n",
            AuthorityUtils.createAuthorityList(AdminGuard.ROLE));
    private final GameAdminClient game = mock(GameAdminClient.class);
    private final GamePaymentRepository repo = mock(GamePaymentRepository.class);
    private final GameMembersController controller = new GameMembersController(new AdminGuard(), game, repo);

    @BeforeEach
    void setUp() {
        LocalDateTime now = LocalDateTime.now();
        when(repo.findAll()).thenReturn(List.of(
                pay(1L, 9900, 0, GamePayStatus.PAID, now), pay(2L, 1100, 1100, GamePayStatus.REFUNDED, now),
                pay(3L, 1980, 0, GamePayStatus.READY, null)));
    }

    private static GamePayment pay(long id, int won, int back, GamePayStatus st, LocalDateTime at) {
        return GamePayment.builder().id(id).orderNo("GS" + id).login("kim").product("stars100").amount(won)
                .refundedAmount(back).status(st).paidAt(at).grantedAt(at).refundSyncedAt(at).createdAt(LocalDateTime.now()).build();
    }

    @SuppressWarnings("unchecked")
    private static Map<String, Object> map(Object o) {
        return (Map<String, Object>) o;
    }

    @Test
    void onlyAdminCanRead() {
        Authentication user = new UsernamePasswordAuthenticationToken("u", "n", AuthorityUtils.createAuthorityList("ROLE_USER"));
        assertThatThrownBy(() -> controller.game(30, user)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> controller.game(30, null)).isInstanceOf(ResponseStatusException.class);
        verifyNoInteractions(game, repo);
    }

    @Test
    void membersAccessAndPaymentsIncludingStore() throws Exception {
        long now = System.currentTimeMillis();
        String day = java.time.LocalDate.now(java.time.ZoneId.of("Asia/Seoul")).toString();
        when(game.members()).thenReturn(new ObjectMapper().readTree("""
                {"since":%1$d,"list":[{"login":"g_1","label":"구글 · ab***@gmail.com","provider":"google","created":%1$d,"seen":%1$d,"login_at":0,"today_sec":61,"won":9900,"pays":1}],
                 "access":[{"login":"g_1","label":null,"at":%1$d,"how":"login"}],"days":[{"day":"%2$s","n":1}],
                 "store":[{"id":"GP9","channel":"google","product":"pass1m","won":9900,"status":"paid","paid_at":%1$d,"refund_won":0,"login":"g_1"}]}
                """.formatted(now, day)));
        Map<String, Object> r = controller.game(7, ADMIN);
        Map<String, Object> m = map(((List<?>) map(r.get("members")).get("list")).get(0));
        assertThat(m).containsEntry("provider", "구글").containsEntry("todayMinutes", 2L).containsEntry("loginAt", null);
        assertThat(map(r.get("payments"))).containsEntry("count", 3L).containsEntry("amount", 19800L)
                .containsEntry("refundedAmount", 1100L).containsEntry("ungranted", 0L);
        assertThat((List<?>) map(r.get("payments")).get("unfinished")).hasSize(1);
        Map<String, Object> last = map(((List<?>) r.get("daily")).get(6));
        assertThat(last).containsEntry("date", day).containsEntry("signups", 1L).containsEntry("visitors", 1L)
                .containsEntry("payCount", 3L).containsEntry("payAmount", 19800L);
    }

    @Test
    void paymentsStillShowWhenGameServerIsDown() {
        when(game.members()).thenThrow(new IllegalStateException("게임 서버 응답 404"));
        Map<String, Object> r = controller.game(30, ADMIN);
        assertThat(map(r.get("members"))).containsEntry("available", false).containsEntry("error", "게임 서버 응답 404");
        assertThat(map(r.get("payments"))).containsEntry("count", 2L).containsEntry("amount", 9900L);
    }
}
