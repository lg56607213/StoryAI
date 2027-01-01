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
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;

/**
 * 접수해 둔 환불 처리. 결제일이 지난 취소는 그날 매출에서 빠지므로, 매출이 모자라 거절된(9029) 환불을 하루 몇 번 다시 취소한다.
 * 기한이 다가와도 안 된 것만 모아 담당자에게 메일을 보낸다(게임: 접수 2영업일 뒤부터, 코인: 1영업일 약속이라 바로).
 */
@Slf4j
@Component
public class RefundRetryJob {

    static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");
    private static final int GAME_MAIL_AFTER = 2;

    private final GamePaymentRepository games;
    private final CoinPaymentRepository coins;
    private final GamePayService gamePay;
    private final CoinPayService coinPay;
    private final EmailNotifier mail;
    private final String to;

    public RefundRetryJob(GamePaymentRepository games, CoinPaymentRepository coins, GamePayService gamePay, CoinPayService coinPay,
                          EmailNotifier mail, @Value("${storyai.payment.refund-mail:jdgp@jdgp.co.kr}") String to) {
        this.games = games;
        this.coins = coins;
        this.gamePay = gamePay;
        this.coinPay = coinPay;
        this.mail = mail;
        this.to = to;
    }

    /** 매출이 쌓이는 낮부터 그날 마감 전까지. */
    @Scheduled(cron = "${storyai.payment.refund-retry-cron:0 30 9,13,17,20,23 * * *}", zone = "Asia/Seoul")
    public void retry() {
        int done = 0;
        for (CoinPayment p : pendingCoins()) { // 약속한 기한이 짧은 코인 먼저
            done += coinPay.retryRefund(p.getId()) ? 1 : 0;
        }
        for (GamePayment p : pendingGames()) {
            done += gamePay.retryRefund(p.getId()) ? 1 : 0;
        }
        if (done > 0) {
            log.info("접수한 환불 {}건 취소 완료", done);
        }
    }

    @Scheduled(cron = "${storyai.payment.refund-mail-cron:0 0 10,18 * * MON-FRI}", zone = "Asia/Seoul")
    public void report() {
        report(LocalDateTime.now());
    }

    void report(LocalDateTime now) {
        LocalDate today = kst(now).toLocalDate();
        List<GamePayment> g = pendingGames().stream().filter(p -> !mailedToday(p.getRefundMailedAt(), today)
                && (p.refundHeld() || businessDays(kst(p.getRefundRequestedAt()).toLocalDate(), today) >= GAME_MAIL_AFTER)).toList();
        List<CoinPayment> c = pendingCoins().stream().filter(p -> !mailedToday(p.getRefundMailedAt(), today)).toList();
        if (g.isEmpty() && c.isEmpty()) {
            return;
        }
        List<String> lines = new ArrayList<>();
        int sum = 0;
        for (CoinPayment p : c) {
            sum += p.getAmount();
            lines.add(line("코인인베스트", p.getOrderNo(), p.getAmount(), p.getPayMethod(), p.getDaoutrx(), p.getRefundRequestedAt(), 1,
                    p.refundHeld(), p.getRefundNote()));
        }
        for (GamePayment p : g) {
            int won = p.getRefundRequestedWon() == null ? p.getAmount() : p.getRefundRequestedWon();
            sum += won;
            lines.add(line("히어로 탐험대", p.getOrderNo(), won, p.getPayMethod(), p.getDaoutrx(), p.getRefundRequestedAt(), 3,
                    p.refundHeld(), p.getRefundNote()));
        }
        String body = "자동으로 취소하지 못한 환불입니다. 직접 처리해 주세요.\n\n" + String.join("\n", lines)
                + "\n처리하는 곳\n"
                + "1) 키움페이 상점관리자(https://agent.kiwoompay.co.kr) > 거래내역 > 해당 결제수단 > 거래번호로 찾아 취소합니다.\n"
                + "2) 취소가능 금액이 모자란다고 나오면 '입금 후 취소'를 신청하고, 나온 계좌로 당일 23시 59분까지 입금합니다.\n"
                + "3) 취소가 끝나면 투데이히어로 관리자 화면(https://todayhero.co.kr/admin)에서 '환불 반영'을 누릅니다(히어로 탐험대 탭, 코인은 고객센터 > 코인인베스트 결제).\n\n"
                + "'확인 필요'가 아닌 것은 서버도 계속 다시 취소합니다. 영업일은 주말만 빼고 셉니다(공휴일은 빼지 않음).\n";
        try {
            mail.sendSimple(to, String.format("[환불 처리 필요] %d건 · %,d원", lines.size(), sum), body);
        } catch (Exception e) {
            log.error("환불 처리 메일을 보내지 못했습니다({}건): {}", lines.size(), e.getMessage());
            return; // 다음 시각에 다시 보낸다
        }
        // 그 사이에 바뀐 값을 덮어쓰지 않게 다시 읽어 적는다
        g.forEach(p -> games.findById(p.getId()).ifPresent(x -> {
            x.setRefundMailedAt(now);
            games.save(x);
        }));
        c.forEach(p -> coins.findById(p.getId()).ifPresent(x -> {
            x.setRefundMailedAt(now);
            coins.save(x);
        }));
    }

    private static String line(String service, String orderNo, int won, String method, String trx, LocalDateTime asked, int days,
                               boolean held, String note) {
        LocalDate due = plusBusinessDays(kst(asked).toLocalDate(), days);
        return String.format("■ %s · %,d원 · %s%s%n주문번호 %s, 거래번호 %s%n접수 %s, 기한 %s%n마지막 답: %s%n", service, won, method,
                held ? " · 확인 필요(이미 취소됐을 수 있음)" : "", orderNo, trx, kst(asked).format(DT), due, note == null ? "-" : note);
    }

    private List<GamePayment> pendingGames() {
        return games.findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(GamePayStatus.PAID);
    }

    private List<CoinPayment> pendingCoins() {
        return coins.findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(CoinPayStatus.PAID);
    }

    private static boolean mailedToday(LocalDateTime at, LocalDate today) {
        return at != null && kst(at).toLocalDate().equals(today);
    }

    /** DB 시각은 서버 시간대의 값이라 한국 시각으로 바꿔 날짜를 센다. */
    private static LocalDateTime kst(LocalDateTime t) {
        return t.atZone(ZoneId.systemDefault()).withZoneSameInstant(KST).toLocalDateTime();
    }

    /** from 다음 날부터 to 까지의 평일 수. */
    static int businessDays(LocalDate from, LocalDate to) {
        int n = 0;
        for (LocalDate d = from.plusDays(1); !d.isAfter(to); d = d.plusDays(1)) {
            n += weekday(d) ? 1 : 0;
        }
        return n;
    }

    static LocalDate plusBusinessDays(LocalDate from, int days) {
        LocalDate d = from;
        for (int n = 0; n < days; ) {
            d = d.plusDays(1);
            n += weekday(d) ? 1 : 0;
        }
        return d;
    }

    private static boolean weekday(LocalDate d) {
        return d.getDayOfWeek() != DayOfWeek.SATURDAY && d.getDayOfWeek() != DayOfWeek.SUNDAY;
    }
}
