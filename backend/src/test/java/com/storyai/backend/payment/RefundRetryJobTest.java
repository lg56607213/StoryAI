package com.storyai.backend.payment;

import com.storyai.backend.coin.CoinPayService;
import com.storyai.backend.domain.coinpay.CoinPayStatus;
import com.storyai.backend.domain.coinpay.CoinPayment;
import com.storyai.backend.domain.coinpay.CoinPaymentRepository;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.game.GamePayService;
import com.storyai.backend.notify.EmailNotifier;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/** 접수한 환불: 다시 취소하는 순서와, 기한이 다가온 것만 하루 한 번 메일로 알리는지. */
class RefundRetryJobTest {

    private final GamePaymentRepository games = mock(GamePaymentRepository.class);
    private final CoinPaymentRepository coins = mock(CoinPaymentRepository.class);
    private final GamePayService gamePay = mock(GamePayService.class);
    private final CoinPayService coinPay = mock(CoinPayService.class);
    private final EmailNotifier mail = mock(EmailNotifier.class);
    private final RefundRetryJob job = new RefundRetryJob(games, coins, gamePay, coinPay, mail, "to@test.example");

    /** 한국 시각을 이 컴퓨터 시간대의 값으로. */
    private static LocalDateTime at(int day, int hour) {
        return LocalDateTime.of(2027, 1, day, hour, 0).atZone(RefundRetryJob.KST)
                .withZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime();
    }

    private final GamePayment g = GamePayment.builder().id(1L).orderNo("GS1-abcdef").login("kid_parent").product("stars100").amount(1100)
            .payMethod("KAKAOPAY").daoutrx("TRX1").status(GamePayStatus.PAID).refundRequestedAt(at(8, 1)).build(); // 금요일 새벽(UTC 로는 목요일)

    @BeforeEach
    void setUp() {
        when(games.findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(GamePayStatus.PAID)).thenReturn(List.of(g));
        when(games.findById(1L)).thenReturn(Optional.of(g));
    }

    @Test
    void weekendsAreNotBusinessDays() {
        assertThat(RefundRetryJob.businessDays(LocalDate.of(2027, 1, 8), LocalDate.of(2027, 1, 11))).isEqualTo(1);
        assertThat(RefundRetryJob.plusBusinessDays(LocalDate.of(2027, 1, 8), 3)).isEqualTo(LocalDate.of(2027, 1, 13));
    }

    @Test
    void gameRefundIsMailedFromTheSecondBusinessDayOncePerDay() throws Exception {
        job.report(at(11, 10));                                             // 월요일: 아직 1영업일
        verify(mail, never()).sendSimple(any(), any(), any());
        job.report(at(12, 10));
        job.report(at(12, 18));                                             // 같은 날은 한 번만
        verify(mail, times(1)).sendSimple(eq("to@test.example"), contains("1건 · 1,100원"), contains("기한 2027-01-13"));
        verify(mail, never()).sendSimple(any(), any(), contains("kid_parent")); // 아이디는 싣지 않는다
        job.report(at(13, 10));
        verify(mail, times(2)).sendSimple(any(), any(), any());
    }

    @Test
    void unknownResultAndCoinRefundAreMailedRightAway() throws Exception {
        g.setRefundHold(true);
        CoinPayment c = CoinPayment.builder().id(2L).orderNo("CW1-abcdef").login("x").product("pass7").amount(9900)
                .payMethod("CARD").daoutrx("TRX2").status(CoinPayStatus.PAID).refundRequestedAt(at(8, 9)).build();
        when(coins.findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(CoinPayStatus.PAID)).thenReturn(List.of(c));
        job.report(at(8, 10));
        verify(mail).sendSimple(anyString(), contains("2건 · 11,000원"), contains("확인 필요"));
    }

    @Test
    void failedMailIsSentAgainNextTime() throws Exception {
        doThrow(new IllegalStateException("off")).when(mail).sendSimple(any(), any(), any());
        job.report(at(12, 10));
        assertThat(g.getRefundMailedAt()).isNull();
    }

    @Test
    void retryAsksEveryAcceptedRefund() {
        job.retry();
        verify(gamePay).retryRefund(1L);
    }
}
