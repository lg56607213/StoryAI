package com.storyai.backend.game;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.payment.KiwoomCancelUnknownException;
import com.storyai.backend.payment.KiwoomLink;
import com.storyai.backend.payment.KiwoomPayClient;
import com.storyai.backend.payment.KiwoomShortBalanceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 게임 결제: 금액 확인, 통지 중복, 지급 실패 뒤 다시 지급, 환불 금액 상한. 키움페이·게임 서버는 흉내 낸다. */
class GamePayServiceTest {

    private static final String ORDER = "GS12-abc123ff";
    private final ObjectMapper om = new ObjectMapper();
    private final Map<Long, GamePayment> rows = new HashMap<>();
    private KiwoomPayClient kiwoom;
    private GameAdminClient game;
    private GamePaymentRepository repo;
    private GamePayService service;

    @BeforeEach
    void setUp() {
        kiwoom = mock(KiwoomPayClient.class);
        game = mock(GameAdminClient.class);
        repo = mock(GamePaymentRepository.class);
        when(kiwoom.isConfigured()).thenReturn(true);
        when(kiwoom.cardMethod()).thenReturn(KiwoomLink.Method.CARD);
        when(kiwoom.resolve(any())).thenReturn(KiwoomLink.Method.CARD);
        when(kiwoom.cpid()).thenReturn("CTEST");
        when(kiwoom.productType(false)).thenReturn("1");
        when(kiwoom.payUrl(any(), anyBoolean())).thenReturn("https://pg.test/card/DaouCardMng.jsp");
        when(kiwoom.linkFields(any(), anyBoolean(), any())).thenAnswer(inv -> KiwoomLink.fields(inv.getArgument(0), "CTEST", inv.getArgument(2)));
        when(repo.save(any())).thenAnswer(inv -> {
            GamePayment p = inv.getArgument(0);
            if (p.getId() == null) {
                p.setId(rows.size() + 1L);
            }
            rows.put(p.getId(), p);
            return p;
        });
        when(repo.findByOrderNo(anyString())).thenAnswer(inv ->
                rows.values().stream().filter(p -> p.getOrderNo().equals(inv.getArgument(0))).findFirst());
        when(repo.findByDaoutrx(anyString())).thenAnswer(inv ->
                rows.values().stream().filter(p -> inv.getArgument(0).equals(p.getDaoutrx())).findFirst());
        when(repo.findById(anyLong())).thenAnswer(inv -> Optional.ofNullable(rows.get((Long) inv.getArgument(0))));
        service = new GamePayService(kiwoom, repo, game);
    }

    private Map<String, String> notice(String order, int amount) {
        return Map.of("ORDERNO", order, "AMOUNT", String.valueOf(amount), "DAOUTRX", "TRX1", "AUTHNO", "A1", "CARDNAME", "카드");
    }

    private ObjectNode quote(int won, int stars) {
        return om.createObjectNode().put("won", won).put("stars", stars).put("reason", "테스트");
    }

    @Test
    void prepareChecksPriceOrderPrefixAndDuplicates() {
        Map<String, Object> out = service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", "CARD");
        @SuppressWarnings("unchecked")
        Map<String, Object> f = (Map<String, Object>) out.get("fields");
        assertThat(out.get("action")).isEqualTo("https://pg.test/card/DaouCardMng.jsp");
        assertThat(f.get("CPID")).isEqualTo("CTEST");
        assertThat(f.get("AMOUNT")).isEqualTo("1100");
        assertThat(f.get("ORDERNO")).isEqualTo(ORDER);
        assertThat(f.get("BILLTYPE")).isEqualTo("1");
        assertThat(f.get("TAXFREECD")).isEqualTo("00");
        assertThat(String.valueOf(f.get("HOMEURL"))).startsWith("https://game.todayhero.co.kr/");
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.READY);
        assertThat(rows.get(1L).getPayMethod()).isEqualTo("CARD");

        assertThatThrownBy(() -> service.prepare("GS12-zzzzzz11", "kid_parent", "stars100", 100, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 값이 상품표와 다름
        assertThatThrownBy(() -> service.prepare("GP12-zzzzzz11", "kid_parent", "stars100", 1100, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 별인데 이용권 주문번호
        assertThatThrownBy(() -> service.prepare("TH12-zzzzzz11", "kid_parent", "pass1m", 9900, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 책 주문번호 꼴
        assertThatThrownBy(() -> service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 같은 주문번호 다시
        assertThatThrownBy(() -> service.prepare("GS12-yyyyyy11", "kid_parent", "stars999", 1100, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 없는 상품
    }

    @Test
    void prepareIsClosedWhileKiwoomIsNotConfigured() {
        when(kiwoom.isConfigured()).thenReturn(false);
        assertThatThrownBy(() -> service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", "CARD"))
                .isInstanceOf(IllegalStateException.class);
        assertThat(rows).isEmpty();
    }

    @Test
    void vaccountIssueKeepsOrderOpenUntilDeposit() {
        when(kiwoom.resolve("VACCOUNT")).thenReturn(KiwoomLink.Method.VACCOUNT);
        Map<String, Object> out = service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", "VACCOUNT");
        @SuppressWarnings("unchecked")
        Map<String, Object> f = (Map<String, Object>) out.get("fields");
        assertThat(String.valueOf(f.get("HOMEURL"))).endsWith("?pay=vacct");
        Map<String, String> issue = new HashMap<>(notice(ORDER, 1100));
        issue.put("PAYMETHOD", "VACCOUNTISSUE");
        issue.put("BANKNAME", "국민은행");
        issue.put("ACCOUNTNO", "12345678901234");
        assertThat(service.handleNotify(issue)).isTrue();                   // 계좌 발급: 성공으로 답하되 지급은 없다
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.READY);
        assertThat(rows.get(1L).getAccountNo()).isEqualTo("12345678901234");
        verify(game, never()).grant(anyString(), anyInt());
        Map<String, String> paid = new HashMap<>(notice(ORDER, 1100));
        paid.put("PAYMETHOD", "VACCOUNT");
        assertThat(service.handleNotify(paid)).isTrue();                    // 입금: 이제 지급
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.PAID);
        verify(game, times(1)).grant(ORDER, 1100);
    }

    @Test
    void prepareEndpointNeedsTheSharedBearer() {
        GameAdminClient real = new GameAdminClient("https://game.test", "s3cret-token", om);
        GamePayController c = new GamePayController(service, repo, real, new com.storyai.backend.auth.AdminGuard());
        var req = new GamePayController.PrepareRequest(ORDER, "kid_parent", "stars100", 1100, "별", "M", "CARD");
        assertThat(c.prepare(null, req).getStatusCode().value()).isEqualTo(404);
        assertThat(c.prepare("Bearer wrong", req).getStatusCode().value()).isEqualTo(404);
        assertThat(rows).isEmpty();
        ResponseEntity<Map<String, Object>> ok = c.prepare("Bearer s3cret-token", req);
        assertThat(ok.getStatusCode().value()).isEqualTo(200);
        // 비밀 값을 넣지 않은 서버는 무엇을 보내도 닫혀 있다
        GamePayController closed = new GamePayController(service, repo, new GameAdminClient("https://game.test", "", om),
                new com.storyai.backend.auth.AdminGuard());
        assertThat(closed.prepare("Bearer ", req).getStatusCode().value()).isEqualTo(404);
        assertThat(closed.prepare("Bearer s3cret-token", req).getStatusCode().value()).isEqualTo(404);
    }

    @Test
    void notifyWithWrongAmountOrUnknownOrderIsRejected() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        assertThat(service.handleNotify(notice("GS12-unknown111", 1100))).isFalse();
        assertThat(service.handleNotify(notice(ORDER, 100))).isFalse();
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.FAILED);
        verify(game, never()).grant(anyString(), anyInt());
    }

    @Test
    void duplicateNotifyGrantsOnce() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        assertThat(service.handleNotify(notice(ORDER, 1100))).isTrue();
        assertThat(service.handleNotify(notice(ORDER, 1100))).isTrue();
        assertThat(service.handleNotify(notice(ORDER, 1100))).isTrue();
        verify(game, times(1)).grant(ORDER, 1100);
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.PAID);
        assertThat(rows.get(1L).getGrantedAt()).isNotNull();
    }

    @Test
    void gameServerDownLeavesPaidButUngrantedThenRetryGrants() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        when(game.grant(ORDER, 1100)).thenThrow(new IllegalStateException("게임 서버에 연결하지 못했습니다."));
        assertThat(service.handleNotify(notice(ORDER, 1100))).isTrue();   // 결제는 유효 — 키움페이에는 성공으로 답한다
        GamePayment p = rows.get(1L);
        assertThat(p.getStatus()).isEqualTo(GamePayStatus.PAID);
        assertThat(p.getGrantedAt()).isNull();
        assertThat(p.getSyncError()).contains("지급 실패");
        assertThat(service.refundQuote(1L).get("won")).isEqualTo(0);       // 미지급 주문은 환불 전에 먼저 지급

        org.mockito.Mockito.reset(game);
        service.regrant(1L);
        assertThat(p.getGrantedAt()).isNotNull();
        assertThat(p.getSyncError()).isNull();
        verify(game, times(1)).grant(ORDER, 1100);
    }

    @Test
    void refundUsesTheQuotedAmountAndNeverMoreThanPaid() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));

        when(game.refundQuote(ORDER)).thenReturn(quote(440, 40));         // 60개 쓰고 40개 남음 → 440원(별 하나 11원, 부가세 포함)
        GamePayment p = service.refund(1L);
        verify(kiwoom).cancel("CARD", "TRX1", 440, "고객 환불");
        verify(game).refund(ORDER, 440, 40);
        assertThat(p.getStatus()).isEqualTo(GamePayStatus.REFUNDED);
        assertThat(p.getRefundedAmount()).isEqualTo(440);
        assertThat(p.getRefundSyncedAt()).isNotNull();

        assertThatThrownBy(() -> service.refund(1L)).isInstanceOf(IllegalArgumentException.class); // 두 번 환불 안 됨
        verify(kiwoom, times(1)).cancel(anyString(), anyString(), anyInt(), anyString());
    }

    @Test
    void refundQuoteAboveThePaidAmountIsCapped() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(999999, 100));
        GamePayment p = service.refund(1L);
        verify(kiwoom).cancel("CARD", "TRX1", 1100, "고객 환불");
        assertThat(p.getRefundedAmount()).isEqualTo(1100);
    }

    @Test
    void yearPassSellsAtItsPriceAndRefundsOnlyTheRemainingPart() {
        assertThatThrownBy(() -> service.prepare("GP12-year0001", "kid_parent", "pass1y", 9900, "M", null))
                .isInstanceOf(IllegalArgumentException.class);              // 1개월 값으로는 못 산다
        service.prepare("GP12-abc123ff", "kid_parent", "pass1y", 59000, "M", null);
        service.handleNotify(notice("GP12-abc123ff", 59000));
        when(game.refundQuote("GP12-abc123ff")).thenReturn(quote(42835, 0)); // 100일 쓰고 265일 남음
        GamePayment p = service.refund(1L);
        verify(kiwoom).cancel("CARD", "TRX1", 42835, "고객 환불");
        assertThat(p.getRefundedAmount()).isEqualTo(42835);
    }

    @Test
    void nothingRefundableMeansNoCardCancel() {
        service.prepare("GP12-abc123ff", "kid_parent", "pass1m", 9900, "M", null);
        service.handleNotify(notice("GP12-abc123ff", 9900));
        when(game.refundQuote("GP12-abc123ff")).thenReturn(quote(0, 0));
        assertThatThrownBy(() -> service.refund(1L)).isInstanceOf(IllegalArgumentException.class);
        verify(kiwoom, never()).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.PAID);
    }

    @Test
    void failedCardCancelChangesNothing() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        doThrow(new IllegalStateException("키움페이 취소 실패")).when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThatThrownBy(() -> service.refund(1L)).isInstanceOf(IllegalStateException.class);
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.PAID);
        assertThat(rows.get(1L).getSyncError()).isEqualTo("취소 실패: 키움페이 취소 실패"); // 관리자 화면에서 사유를 본다
        verify(game, never()).refund(anyString(), anyInt(), anyInt());
    }

    @Test
    void withdrawAnswers409OnlyWhenCancelSurelyFailed() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        when(game.tokenMatches("t")).thenReturn(true);
        GamePayController web = new GamePayController(service, repo, game, null);
        var req = new GamePayController.WithdrawRequest(ORDER);

        doThrow(new IllegalStateException("거절")).when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(web.withdraw("Bearer t", req).getStatusCode().value()).isEqualTo(409);

        doThrow(new KiwoomCancelUnknownException("답 없음", null)).when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(web.withdraw("Bearer t", req).getStatusCode().value()).isEqualTo(502); // 게임 서버가 우편을 잠근 채 둔다
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.PAID);
        assertThat(rows.get(1L).getSyncError()).startsWith("취소 결과 확인 필요");
    }

    private void shortBalance() {
        doThrow(new KiwoomShortBalanceException("[9029] 부족")).when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
    }

    @Test
    void shortBalanceIsAcceptedThenCancelledLater() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        when(game.tokenMatches("t")).thenReturn(true);
        shortBalance();
        var res = new GamePayController(service, repo, game, null).withdraw("Bearer t", new GamePayController.WithdrawRequest(ORDER));
        assertThat(res.getStatusCode().value()).isEqualTo(202);             // 접수 — 게임 서버는 우편을 잠근 채 둔다
        assertThat(res.getBody().get("status")).isEqualTo("PAID");
        assertThat(res.getBody().get("refundRequestedAt")).isNotNull();
        GamePayment p = rows.get(1L);
        var asked = p.getRefundRequestedAt();
        assertThat(service.retryRefund(1L)).isFalse();
        assertThat(p.getRefundRequestedAt()).isEqualTo(asked);              // 접수한 때는 그대로

        org.mockito.Mockito.doNothing().when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(service.retryRefund(1L)).isTrue();
        assertThat(p.getStatus()).isEqualTo(GamePayStatus.REFUNDED);
        verify(game, times(1)).refund(ORDER, 1100, 100);
        assertThat(service.retryRefund(1L)).isFalse();                      // 끝난 것은 다시 보내지 않는다
        verify(kiwoom, times(3)).cancel(anyString(), anyString(), anyInt(), anyString());
    }

    @Test
    void unknownResultStopsAutomaticRetry() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        shortBalance();
        service.refund(1L);
        doThrow(new KiwoomCancelUnknownException("답 없음", null)).when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(service.retryRefund(1L)).isFalse();
        assertThat(rows.get(1L).refundHeld()).isTrue();
        service.retryRefund(1L);
        verify(kiwoom, times(2)).cancel(anyString(), anyString(), anyInt(), anyString());
        service.resyncRefund(1L);                                           // 상점관리자에서 확인한 뒤 '환불 반영'
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.REFUNDED);
        verify(game).refund(ORDER, 1100, 100);
    }

    @Test
    void waitingRefundKeepsThePassAmountButNotSpentStars() {
        String pass = "GP12-abc123ff";
        service.prepare(pass, "kid_parent", "pass1m", 9900, "M", null);
        service.handleNotify(notice(pass, 9900));
        when(game.refundQuote(pass)).thenReturn(quote(9900, 0));
        shortBalance();
        service.refund(1L);
        when(game.refundQuote(pass)).thenReturn(quote(0, 0));               // 기다리는 동안 7일이 지났다
        org.mockito.Mockito.doNothing().when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        assertThat(service.retryRefund(1L)).isTrue();
        assertThat(rows.get(1L).getRefundedAmount()).isEqualTo(9900);

        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(Map.of("ORDERNO", ORDER, "AMOUNT", "1100", "DAOUTRX", "TRX2"));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        shortBalance();
        service.refund(2L);
        when(game.refundQuote(ORDER)).thenReturn(quote(440, 40));           // 기다리는 동안 60개를 썼다
        org.mockito.Mockito.doNothing().when(kiwoom).cancel(anyString(), anyString(), anyInt(), anyString());
        service.retryRefund(2L);
        verify(kiwoom).cancel("CARD", "TRX2", 440, "고객 환불");
    }

    @Test
    void cancelNoticeWritesTheLedgerOnce() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        Map<String, String> n = Map.of("PAYMETHOD", "KAKAOCANCEL", "DAOUTRX", "TRX1", "AMOUNT", "1100");
        assertThat(service.handleCancelNotify(Map.of("DAOUTRX", "OTHER", "AMOUNT", "1100"))).isFalse();
        assertThat(service.handleCancelNotify(n)).isTrue();
        assertThat(service.handleCancelNotify(n)).isTrue();
        assertThat(rows.get(1L).getStatus()).isEqualTo(GamePayStatus.REFUNDED);
        verify(game, times(1)).refund(ORDER, 1100, 100);
        verify(kiwoom, never()).cancel(anyString(), anyString(), anyInt(), anyString());
    }

    @Test
    void ledgerOnlyRefundNeedsAnAcceptedRequest() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        assertThatThrownBy(() -> service.resyncRefund(1L)).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void refundSyncFailureIsKeptAndCanBeResent() {
        service.prepare(ORDER, "kid_parent", "stars100", 1100, "M", null);
        service.handleNotify(notice(ORDER, 1100));
        when(game.refundQuote(ORDER)).thenReturn(quote(1100, 100));
        when(game.refund(eq(ORDER), anyInt(), anyInt())).thenThrow(new IllegalStateException("게임 서버에 연결하지 못했습니다."));
        GamePayment p = service.refund(1L);
        assertThat(p.getStatus()).isEqualTo(GamePayStatus.REFUNDED);       // 카드 취소는 끝났다
        assertThat(p.getRefundSyncedAt()).isNull();
        assertThat(p.getSyncError()).contains("환불 반영 실패");

        org.mockito.Mockito.reset(game);
        service.resyncRefund(1L);
        assertThat(p.getRefundSyncedAt()).isNotNull();
        verify(game).refund(ORDER, 1100, 100);
        verify(kiwoom, times(1)).cancel(anyString(), anyString(), anyInt(), anyString()); // 카드 취소를 다시 하지 않는다
    }

    @Test
    void bookOrdersAreNotGameOrders() {
        assertThat(GamePayService.isGameOrder("TH12-abc")).isFalse();
        assertThat(GamePayService.isGameOrder("FREE12-abc")).isFalse();
        assertThat(GamePayService.isGameOrder(null)).isFalse();
        assertThat(GamePayService.isGameOrder("GS1-abcdef")).isTrue();
        assertThat(GamePayService.isGameOrder("GP1-abcdef")).isTrue();
    }
}
