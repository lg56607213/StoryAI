package com.storyai.backend.coin;

import com.storyai.backend.notify.EmailNotifier;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 코인레이더 충전금 환불 요청을 담당자 메일(storyai.coin.refund-mail)로 보낸다.
 * 코인 서버가 자기 키로 서명해 보낸 요청만 받는다(서명 대상 "요청번호|아이디|refund|금액|시각"). 같은 요청번호는 한 번만 보낸다.
 * 실제 환불(결제 취소)은 담당자가 관리자 화면에서 하고, 코인 관리자 페이지에서 [환불 완료]를 누른다.
 */
@Slf4j
@Service
public class CoinRefundMail {

    private static final Pattern REQ = Pattern.compile("^CR[0-9]{1,12}-[a-z0-9]{6,24}$");
    private static final int MAX_DETAIL = 4000;

    private final CoinPayService pay;
    private final EmailNotifier mail;
    private final String to;
    /** 최근에 보낸 요청번호(서명 유효 시간 안에 같은 요청을 다시 보내는 것을 막는다). */
    private final Map<String, Long> sent = Collections.synchronizedMap(new LinkedHashMap<>(64, 0.75f, false) {
        @Override
        protected boolean removeEldestEntry(Map.Entry<String, Long> e) {
            return size() > 500;
        }
    });

    public CoinRefundMail(CoinPayService pay, EmailNotifier mail,
                          @Value("${storyai.coin.refund-mail:jdgp@jdgp.co.kr}") String to) {
        this.pay = pay;
        this.mail = mail;
        this.to = to;
    }

    /** 결과: "sent" | "dup" | "bad-sign" | "bad" | "off"(메일 수단 없음) | "fail". */
    public String send(String reqNo, String login, int amount, long ts, String signature, String detail) {
        if (!pay.signatureOk(reqNo, login, "refund", amount, ts, signature, System.currentTimeMillis() / 1000)) {
            return "bad-sign";
        }
        if (reqNo == null || !REQ.matcher(reqNo).matches() || amount <= 0) {
            return "bad";
        }
        if (sent.containsKey(reqNo)) {
            return "dup";
        }
        if (!mail.isConfigured()) {
            log.warn("코인 환불 요청 {} — 메일 발송 수단이 없어 보내지 못함", reqNo);
            return "off";
        }
        String body = "코인레이더(www.coininvest.co.kr) AI 충전금 환불 요청이 들어왔습니다.\n\n"
                + "요청번호: " + reqNo + "\n"
                + "회원 아이디: " + login + "\n"
                + String.format("환불할 금액: %,d원 (쓰지 않은 충전금, 회원 화면에서는 이미 빠져 있음)%n%n", amount)
                + (detail == null ? "" : detail.length() > MAX_DETAIL ? detail.substring(0, MAX_DETAIL) : detail) + "\n\n"
                + "처리 순서\n"
                + "1) StoryAI 관리자 화면(/api/admin/coin-payments)에서 해당 충전 결제를 취소(환불)합니다.\n"
                + "2) 코인레이더 관리자 페이지의 [환불 요청]에서 [환불 완료]를 누릅니다. 환불하지 않기로 했다면 [거절]을 누르면 충전금이 회원에게 돌아갑니다.\n"
                + "회원에게는 '요청 후 1영업일 안에 환불된다'고 안내되어 있습니다.\n";
        try {
            mail.sendSimple(to, String.format("[코인레이더] 충전금 환불 요청 %s · %,d원", login, amount), body);
            sent.put(reqNo, System.currentTimeMillis());
            log.info("코인 환불 요청 메일 보냄 {} {}원", reqNo, amount);
            return "sent";
        } catch (Exception e) {
            log.warn("코인 환불 요청 메일 실패 {}: {}", reqNo, e.toString());
            return "fail";
        }
    }
}
