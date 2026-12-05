package com.storyai.backend.game;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.payment.KiwoomPayClient;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 게임 결제(별 충전 · 이야기 이용권). 키움페이는 상점마다 통지 주소가 하나라서 책 결제와 같은 통지 주소를 쓰고,
 * 주문번호 앞 글자(GS/GP)로 갈라 여기로 온다.
 * <ol>
 *   <li>prepare: 게임 서버가 만든 주문을 받아 금액을 상품표로 다시 확인하고 결제창 값을 만든다.</li>
 *   <li>handleNotify: 승인 통지의 금액을 확인하고 PAID 로 바꾼 뒤 게임 서버에 지급을 요청한다.
 *       지급 요청이 실패해도 결제는 유효하므로 PAID 로 두고(미지급) 관리자가 다시 보낼 수 있게 한다.</li>
 *   <li>refund: 게임 서버에 환불 가능 금액을 묻고 → 카드 취소 → 게임 서버 장부에 적는다.</li>
 * </ol>
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GamePayService {

    private static final Pattern ORDER = Pattern.compile("^G[SP][0-9]{1,12}-[a-z0-9]{6,24}$");

    private final KiwoomPayClient kiwoom;
    private final GamePaymentRepository repo;
    private final GameAdminClient game;

    @Value("${storyai.game.base-url:https://game.todayhero.co.kr}")
    private String gameUrl = "https://game.todayhero.co.kr";

    public static boolean isGameOrder(String orderNo) {
        return orderNo != null && (orderNo.startsWith("GS") || orderNo.startsWith("GP"));
    }

    /** 결제창에 보낼 값. 금액은 상품표의 값이어야 하고, 주문번호는 상품 종류와 맞아야 한다. */
    public Map<String, Object> prepare(String orderNo, String login, String productCode, int amount, String type) {
        GameProduct product = GameProduct.of(productCode)
                .orElseThrow(() -> new IllegalArgumentException("살 수 없는 상품입니다."));
        if (orderNo == null || !ORDER.matcher(orderNo).matches() || !orderNo.startsWith(product.orderPrefix())) {
            throw new IllegalArgumentException("주문번호가 올바르지 않습니다.");
        }
        if (login == null || !login.matches("^[a-z0-9_]{4,20}$")) {
            throw new IllegalArgumentException("회원 아이디가 올바르지 않습니다.");
        }
        if (amount != product.won()) {
            throw new IllegalArgumentException("결제 금액이 상품 가격과 다릅니다.");
        }
        if (!kiwoom.isConfigured()) {
            throw new IllegalStateException("결제가 아직 활성화되지 않았습니다. (PG 설정 완료 후 가능)");
        }
        if (repo.findByOrderNo(orderNo).isPresent()) {
            throw new IllegalArgumentException("이미 받은 주문번호입니다.");
        }
        String payMethod = kiwoom.cardMethod();
        String reqType = "P".equalsIgnoreCase(type) ? "P" : "M";
        repo.save(GamePayment.builder()
                .orderNo(orderNo).login(login).product(product.code()).amount(amount)
                .payMethod(payMethod).status(GamePayStatus.READY).build());

        String enc = kiwoom.requestHash(payMethod, reqType, orderNo, amount);
        String base = gameUrl.replaceAll("/+$", "");
        Map<String, Object> fields = new LinkedHashMap<>();
        fields.put("PAYMETHOD", payMethod);
        fields.put("TYPE", reqType);
        fields.put("CPID", kiwoom.cpid());
        fields.put("ORDERNO", orderNo);
        fields.put("PRODUCTTYPE", kiwoom.productType(false)); // 디지털
        fields.put("AMOUNT", String.valueOf(amount));
        fields.put("PRODUCTNAME", "히어로 탐험대 " + product.label());
        fields.put("PRODUCTCODE", product.code());
        fields.put("USERID", login);
        fields.put("USERNAME", "");
        fields.put("EMAIL", "");
        fields.put("TAXFREECD", "00");
        fields.put("KIWOOM_ENC", enc);
        fields.put("HOMEURL", base + "/?pay=done");
        fields.put("FAILURL", base + "/?pay=fail");
        fields.put("CLOSEURL", base + "/?pay=cancel");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("action", kiwoom.linkEncUrl());
        out.put("fields", fields);
        out.put("orderNo", orderNo);
        out.put("amount", amount);
        return out;
    }

    /** 승인 통지. 금액이 다르면 실패로 적고 거절한다. 같은 통지가 다시 와도 한 번만 처리한다. */
    public boolean handleNotify(Map<String, String> params) {
        String orderNo = params.get("ORDERNO");
        GamePayment p = repo.findByOrderNo(orderNo).orElse(null);
        if (p == null) {
            log.warn("게임 결제 통지: 알 수 없는 주문번호 {}", orderNo);
            return false;
        }
        if (p.getStatus() == GamePayStatus.PAID || p.getStatus() == GamePayStatus.REFUNDED) {
            if (p.getStatus() == GamePayStatus.PAID && p.getGrantedAt() == null) {
                grant(p); // 지난번에 지급이 실패했으면 이번에 다시 해 본다(게임 서버가 한 번만 준다)
            }
            return true;
        }
        int notified = parseInt(params.get("AMOUNT"));
        if (notified != p.getAmount()) {
            log.error("게임 결제 금액 불일치 order={} 요청={} 통지={}", orderNo, p.getAmount(), notified);
            p.setStatus(GamePayStatus.FAILED);
            p.setFailReason("금액 불일치: 요청 " + p.getAmount() + " / 통지 " + notified);
            repo.save(p);
            return false;
        }
        p.setStatus(GamePayStatus.PAID);
        p.setDaoutrx(params.get("DAOUTRX"));
        p.setAuthNo(params.get("AUTHNO"));
        p.setCardName(params.get("CARDNAME"));
        p.setPaidAt(LocalDateTime.now());
        repo.save(p);
        grant(p);
        log.info("게임 결제 승인 order={} amount={} 지급={}", orderNo, notified, p.getGrantedAt() != null);
        return true;
    }

    /** 게임 서버에 지급 요청. 실패하면 사유를 적어 두고 PAID(미지급)로 남긴다. */
    public GamePayment grant(GamePayment p) {
        if (p.getStatus() != GamePayStatus.PAID) {
            throw new IllegalArgumentException("결제가 끝난 주문만 지급할 수 있습니다.");
        }
        try {
            game.grant(p.getOrderNo(), p.getAmount());
            p.setGrantedAt(LocalDateTime.now());
            p.setSyncError(null);
        } catch (Exception e) {
            log.error("게임 지급 실패 order={}: {}", p.getOrderNo(), e.getMessage());
            p.setSyncError(cut("지급 실패: " + e.getMessage()));
        }
        return repo.save(p);
    }

    public GamePayment regrant(Long id) {
        return grant(find(id));
    }

    /** 지금 환불하면 얼마인지(게임 서버가 계산). { won, stars, reason, paidWon } */
    public Map<String, Object> refundQuote(Long id) {
        GamePayment p = find(id);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", p.getId());
        out.put("orderNo", p.getOrderNo());
        out.put("paidWon", p.getAmount());
        if (p.getStatus() != GamePayStatus.PAID || p.getGrantedAt() == null) {
            out.put("won", 0);
            out.put("stars", 0);
            out.put("reason", p.getStatus() == GamePayStatus.REFUNDED ? "이미 환불한 주문입니다."
                    : p.getStatus() == GamePayStatus.PAID ? "아직 지급되지 않은 주문입니다. 먼저 다시 지급해 주세요."
                    : "결제가 끝나지 않은 주문입니다.");
            return out;
        }
        JsonNode q = game.refundQuote(p.getOrderNo());
        out.put("won", Math.max(0, Math.min(p.getAmount(), q.path("won").asInt(0))));
        out.put("stars", Math.max(0, q.path("stars").asInt(0)));
        out.put("reason", q.path("reason").asText(""));
        return out;
    }

    /**
     * 환불. 게임 서버가 계산한 금액만큼만 카드 취소를 하고, 그 결과를 게임 서버 장부에 적는다.
     * 결제 금액보다 많이, 또는 두 번 환불하지 않는다.
     */
    public GamePayment refund(Long id) {
        GamePayment p = find(id);
        if (p.getStatus() == GamePayStatus.REFUNDED) {
            throw new IllegalArgumentException("이미 환불한 주문입니다.");
        }
        Map<String, Object> q = refundQuote(id);
        int won = (int) q.get("won");
        int stars = (int) q.get("stars");
        if (won <= 0) {
            throw new IllegalArgumentException(String.valueOf(q.get("reason")));
        }
        if (won > p.getAmount() - p.refunded()) {
            throw new IllegalArgumentException("결제한 금액보다 많이 환불할 수 없습니다.");
        }
        kiwoom.cancel(p.getPayMethod(), p.getDaoutrx(), won, "고객 환불"); // 실패하면 예외 — 아무것도 바꾸지 않는다
        p.setStatus(GamePayStatus.REFUNDED);
        p.setRefundedAmount(won);
        p.setRefundedStars(stars);
        p.setRefundedAt(LocalDateTime.now());
        repo.save(p);
        log.info("게임 결제 환불 order={} won={} stars={}", p.getOrderNo(), won, stars);
        return syncRefund(p);
    }

    /** 카드 취소는 끝났는데 게임 서버 반영이 안 됐을 때 다시 보낸다(게임 서버가 한 번만 적는다). */
    public GamePayment resyncRefund(Long id) {
        GamePayment p = find(id);
        if (p.getStatus() != GamePayStatus.REFUNDED) {
            throw new IllegalArgumentException("환불한 주문이 아닙니다.");
        }
        return syncRefund(p);
    }

    private GamePayment syncRefund(GamePayment p) {
        try {
            game.refund(p.getOrderNo(), p.refunded(), p.getRefundedStars() == null ? 0 : p.getRefundedStars());
            p.setRefundSyncedAt(LocalDateTime.now());
            p.setSyncError(null);
        } catch (Exception e) {
            log.error("게임 환불 반영 실패 order={}: {}", p.getOrderNo(), e.getMessage());
            p.setSyncError(cut("환불 반영 실패: " + e.getMessage()));
        }
        return repo.save(p);
    }

    private GamePayment find(Long id) {
        return repo.findById(id).orElseThrow(() -> new IllegalArgumentException("결제 내역을 찾을 수 없습니다."));
    }

    private static String cut(String s) {
        return s.length() > 290 ? s.substring(0, 290) : s;
    }

    private static int parseInt(String s) {
        try {
            return s == null ? -1 : Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }
}
