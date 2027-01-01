package com.storyai.backend.coin;

import com.storyai.backend.domain.coinpay.CoinPayStatus;
import com.storyai.backend.domain.coinpay.CoinPayment;
import com.storyai.backend.domain.coinpay.CoinPaymentRepository;
import com.storyai.backend.payment.KiwoomLink;
import com.storyai.backend.payment.KiwoomPayClient;
import com.storyai.backend.payment.KiwoomShortBalanceException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyBoolean;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 코인 결제: 서명 확인, 금액 확인, 통지 중복, 알림 실패 뒤 다시 알림, 환불. 키움페이·코인 서버는 흉내 낸다. */
class CoinPayServiceTest {

    private static final String ORDER = "CW12-abc123ff";

    private final Map<Long, CoinPayment> rows = new HashMap<>();
    private final List<String> pings = new ArrayList<>();
    private boolean pingOk = true;
    private KiwoomPayClient kiwoom;
    private KeyPair keys;
    private CoinPayService service;

    @BeforeEach
    void setUp() throws Exception {
        kiwoom = mock(KiwoomPayClient.class);
        CoinPaymentRepository repo = mock(CoinPaymentRepository.class);
        when(kiwoom.isConfigured()).thenReturn(true);
        when(kiwoom.resolve(any())).thenReturn(KiwoomLink.Method.CARD);
        when(kiwoom.productType(false)).thenReturn("1");
        when(kiwoom.payUrl(any(), anyBoolean())).thenReturn("https://pg.test/card/DaouCardMng.jsp");
        when(kiwoom.linkFields(any(), anyBoolean(), any())).thenAnswer(inv -> KiwoomLink.fields(inv.getArgument(0), "CTEST", inv.getArgument(2)));
        when(repo.save(any())).thenAnswer(inv -> {
            CoinPayment p = inv.getArgument(0);
            if (p.getId() == null) {
                p.setId(rows.size() + 1L);
            }
            rows.put(p.getId(), p);
            return p;
        });
        when(repo.findByOrderNo(anyString())).thenAnswer(inv ->
                rows.values().stream().filter(p -> p.getOrderNo().equals(inv.getArgument(0))).findFirst());
        when(repo.findById(anyLong())).thenAnswer(inv -> Optional.ofNullable(rows.get((Long) inv.getArgument(0))));
        keys = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
        String pub = Base64.getEncoder().encodeToString(keys.getPublic().getEncoded());
        service = new CoinPayService(kiwoom, repo, "https://coin.test/", pub) {
            @Override
            protected boolean ping(String orderNo) {
                pings.add(orderNo);
                return pingOk;
            }
        };
    }

    private String sign(String text) throws Exception {
        Signature s = Signature.getInstance("Ed25519");
        s.initSign(keys.getPrivate());
        s.update(text.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(s.sign());
    }

    private Map<String, String> notice(String order, int amount) {
        return Map.of("ORDERNO", order, "AMOUNT", String.valueOf(amount), "DAOUTRX", "TRX1", "AUTHNO", "A1", "CARDNAME", "카드");
    }

    @Test
    void signatureMustComeFromCoinServerAndBeFresh() throws Exception {
        long now = 1_800_000_000L;
        String sig = sign(CoinPayService.signedText(ORDER, "tester1", "pass7", 9900, now));
        assertTrue(service.signatureOk(ORDER, "tester1", "pass7", 9900, now, sig, now + 10));
        assertFalse(service.signatureOk(ORDER, "tester1", "pass7", 100, now, sig, now));          // 금액을 바꾸면 틀린다
        assertFalse(service.signatureOk(ORDER, "other11", "pass7", 9900, now, sig, now));        // 회원을 바꿔도 틀린다
        assertFalse(service.signatureOk(ORDER, "tester1", "pass7", 9900, now, sig, now + 301));  // 오래된 요청
        assertFalse(service.signatureOk(ORDER, "tester1", "pass7", 9900, now, "AAAA", now));
        assertFalse(service.signatureOk(ORDER, "tester1", "pass7", 9900, now, null, now));
        CoinPayService noKey = new CoinPayService(kiwoom, mock(CoinPaymentRepository.class), "https://coin.test", "");
        assertFalse(noKey.signatureOk(ORDER, "tester1", "pass7", 9900, now, sig, now));           // 공개키가 없으면 모두 거절
    }

    @Test
    void prepareChecksProductPriceAndOrderNumber() {
        Map<String, Object> out = service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD");
        @SuppressWarnings("unchecked")
        Map<String, String> f = (Map<String, String>) out.get("fields");
        assertEquals("9900", f.get("AMOUNT"));
        assertEquals(ORDER, f.get("ORDERNO"));
        assertTrue(f.containsValue("https://coin.test/subscribe?pay=done&order=" + ORDER));
        assertThrows(IllegalArgumentException.class, () -> service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD"));      // 같은 주문 두 번
        assertThrows(IllegalArgumentException.class, () -> service.prepare("CW13-abc123ff", "tester1", "pass7", 100, "P", "CARD"));
        assertThrows(IllegalArgumentException.class, () -> service.prepare("CC13-abc123ff", "tester1", "pass7", 9900, "P", "CARD")); // 앞 글자가 상품과 다름
        assertThrows(IllegalArgumentException.class, () -> service.prepare("CW13-abc123ff", "tester1", "nothing", 9900, "P", "CARD"));
        assertThrows(IllegalArgumentException.class, () -> service.prepare("GS13-abc123ff", "tester1", "pass7", 9900, "P", "CARD"));
        service.prepare("CC14-abc123ff", "kakao_1a2b3c4d", "credit5000", 5000, "M", "CARD");
        assertTrue(CoinPayService.isCoinOrder(ORDER) && CoinPayService.isCoinOrder("CC1-x") && !CoinPayService.isCoinOrder("GS1-x")
                && !CoinPayService.isCoinOrder("TH1"));
    }

    @Test
    void notifyMarksPaidOnceAndTellsCoinServer() {
        service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD");
        assertEquals("READY", service.status(ORDER).get("status"));
        assertFalse(service.handleNotify(notice("CW99-zzzzzzzz", 9900)));                       // 모르는 주문
        assertTrue(service.handleNotify(notice(ORDER, 9900)));
        CoinPayment p = rows.get(1L);
        assertEquals(CoinPayStatus.PAID, p.getStatus());
        assertNotNull(p.getNotifiedAt());
        assertEquals(List.of(ORDER), pings);
        assertTrue(service.handleNotify(notice(ORDER, 9900)));                                  // 같은 통지가 다시 와도
        assertEquals(1, pings.size());                                                          // 다시 알리지 않는다
        assertEquals(Map.of("status", "PAID", "orderNo", ORDER, "product", "pass7", "amount", 9900), service.status(ORDER));
        assertEquals("NONE", service.status("CW0-nothing00").get("status"));
    }

    @Test
    void wrongAmountFailsAndFailedPingIsRetried() {
        service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD");
        assertFalse(service.handleNotify(notice(ORDER, 100)));
        assertEquals(CoinPayStatus.FAILED, rows.get(1L).getStatus());
        assertTrue(pings.isEmpty());

        pingOk = false;
        service.prepare("CC15-abc123ff", "tester1", "credit10000", 10000, "P", "CARD");
        assertTrue(service.handleNotify(notice("CC15-abc123ff", 10000)));                       // 알림이 실패해도 결제는 승인
        assertNull(rows.get(2L).getNotifiedAt());
        pingOk = true;
        assertTrue(service.handleNotify(notice("CC15-abc123ff", 10000)));                       // 재통지 때 다시 알린다
        assertNotNull(rows.get(2L).getNotifiedAt());
    }

    @Test
    void refundCancelsFullAmountOnce() {
        service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD");
        assertThrows(IllegalArgumentException.class, () -> service.refund(1L));                  // 결제 전
        verify(kiwoom, never()).cancel(any(), any(), anyInt(), any());
        service.handleNotify(notice(ORDER, 9900));
        assertEquals(CoinPayStatus.REFUNDED, service.refund(1L).getStatus());
        verify(kiwoom).cancel("CARD", "TRX1", 9900, "고객 환불");
        assertThrows(IllegalArgumentException.class, () -> service.refund(1L));
        assertEquals("REFUNDED", service.status(ORDER).get("status"));
    }

    @Test
    void shortBalanceIsKeptAndRetriedUntilCancelled() {
        service.prepare(ORDER, "tester1", "pass7", 9900, "P", "CARD");
        service.handleNotify(notice(ORDER, 9900));
        assertThrows(IllegalArgumentException.class, () -> service.markRefunded(1L));            // 접수하지 않은 것은 장부만 바꿀 수 없다
        org.mockito.Mockito.doThrow(new KiwoomShortBalanceException("[9029]")).when(kiwoom).cancel(any(), any(), anyInt(), any());
        assertTrue(service.refund(1L).refundPending());
        assertEquals("PAID", service.status(ORDER).get("status"));
        assertFalse(service.retryRefund(1L));
        org.mockito.Mockito.doNothing().when(kiwoom).cancel(any(), any(), anyInt(), any());
        assertTrue(service.retryRefund(1L));
        assertEquals("REFUNDED", service.status(ORDER).get("status"));
    }
}
