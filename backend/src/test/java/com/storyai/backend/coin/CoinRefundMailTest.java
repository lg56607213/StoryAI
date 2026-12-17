package com.storyai.backend.coin;

import com.storyai.backend.domain.coinpay.CoinPaymentRepository;
import com.storyai.backend.notify.EmailNotifier;
import com.storyai.backend.payment.KiwoomPayClient;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.Signature;
import java.util.Base64;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 코인 충전금 환불 요청 메일: 서명한 요청만, 같은 요청은 한 번만, 메일 수단이 없거나 실패하면 실패로 알린다. */
class CoinRefundMailTest {

    private static final String REQ = "CR12-abc123ff00";
    private KeyPair keys;
    private EmailNotifier mail;
    private CoinRefundMail refund;

    @BeforeEach
    void setUp() throws Exception {
        keys = KeyPairGenerator.getInstance("Ed25519").generateKeyPair();
        String pub = Base64.getEncoder().encodeToString(keys.getPublic().getEncoded());
        CoinPayService pay = new CoinPayService(mock(KiwoomPayClient.class), mock(CoinPaymentRepository.class), "https://coin.test", pub);
        mail = mock(EmailNotifier.class);
        when(mail.isConfigured()).thenReturn(true);
        refund = new CoinRefundMail(pay, mail, "refund@test.example");
    }

    private String sign(String req, String login, int amount, long ts) throws Exception {
        Signature s = Signature.getInstance("Ed25519");
        s.initSign(keys.getPrivate());
        s.update(CoinPayService.signedText(req, login, "refund", amount, ts).getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(s.sign());
    }

    @Test
    void sendsOnlySignedRequestsOnce() throws Exception {
        long now = System.currentTimeMillis() / 1000;
        String sig = sign(REQ, "tester1", 4700, now);
        assertEquals("bad-sign", refund.send(REQ, "tester1", 99999, now, sig, "x"));          // 금액을 바꾸면 거절
        assertEquals("bad-sign", refund.send(REQ, "tester1", 4700, now, "AAAA", "x"));
        verify(mail, never()).sendSimple(anyString(), anyString(), anyString());
        assertEquals("sent", refund.send(REQ, "tester1", 4700, now, sig, "충전 결제: CC12-aaa"));
        verify(mail).sendSimple(eq("refund@test.example"), contains("4,700원"), contains("CC12-aaa"));
        assertEquals("dup", refund.send(REQ, "tester1", 4700, now, sig, "x"));                // 같은 요청은 한 번만
        verify(mail, times(1)).sendSimple(anyString(), anyString(), anyString());
        String bad = sign("CW12-abc123ff00", "tester1", 4700, now);
        assertEquals("bad", refund.send("CW12-abc123ff00", "tester1", 4700, now, bad, "x"));  // 환불 요청 번호 형식만
    }

    @Test
    void reportsWhenMailCannotGo() throws Exception {
        long now = System.currentTimeMillis() / 1000;
        when(mail.isConfigured()).thenReturn(false);
        assertEquals("off", refund.send(REQ, "tester1", 1000, now, sign(REQ, "tester1", 1000, now), ""));
        when(mail.isConfigured()).thenReturn(true);
        doThrow(new RuntimeException("smtp down")).when(mail).sendSimple(anyString(), anyString(), anyString());
        assertEquals("fail", refund.send(REQ, "tester1", 1000, now, sign(REQ, "tester1", 1000, now), ""));
    }
}
