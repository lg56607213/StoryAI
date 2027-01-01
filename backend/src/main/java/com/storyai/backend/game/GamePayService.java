package com.storyai.backend.game;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.payment.KiwoomCancelUnknownException;
import com.storyai.backend.payment.KiwoomLink;
import com.storyai.backend.payment.KiwoomLink.Method;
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
 *   <li>prepare: 게임 서버가 만든 주문을 받아 금액을 상품표로 다시 확인하고 결제창(페이지 링크) 값을 만든다.</li>
 *   <li>handleNotify: 승인 통지의 금액을 확인하고 PAID 로 바꾼 뒤 게임 서버에 지급을 요청한다.
 *       지급 요청이 실패해도 결제는 유효하므로 PAID 로 두고(미지급) 관리자가 다시 보낼 수 있게 한다.
 *       가상계좌는 발급 통지(계좌만 적어 둠) 뒤 입금 통지에서 지급한다.</li>
 *   <li>refund: 게임 서버에 환불 가능 금액을 묻고 → 취소 API → 게임 서버 장부에 적는다.</li>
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
    public Map<String, Object> prepare(String orderNo, String login, String productCode, int amount, String type, String methodCode) {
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
        Method method = kiwoom.resolve(methodCode);
        boolean mobile = !"P".equalsIgnoreCase(type);
        repo.save(GamePayment.builder()
                .orderNo(orderNo).login(login).product(product.code()).amount(amount)
                .payMethod(method.name()).status(GamePayStatus.READY).build());

        String base = gameUrl.replaceAll("/+$", "");
        KiwoomLink.Order order = new KiwoomLink.Order(
                orderNo, amount,
                kiwoom.productType(false), // 디지털
                "히어로 탐험대 " + product.label(),
                product.code(),
                login, "", "",
                base + "/?pay=" + (method == Method.VACCOUNT ? "vacct" : "done"),
                base + "/?pay=fail",
                base + "/?pay=cancel");

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("action", kiwoom.payUrl(method, mobile));
        out.put("fields", kiwoom.linkFields(method, mobile, order));
        out.put("orderNo", orderNo);
        out.put("amount", amount);
        out.put("method", method.name());
        out.put("label", method.label());
        out.put("popup", Map.of("w", method.popupW(), "h", method.popupH()));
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
        String payMethod = params.get("PAYMETHOD") == null ? "" : params.get("PAYMETHOD").trim().toUpperCase();
        if ("VACCOUNTISSUE".equals(payMethod)) {
            // 가상계좌가 발급됐을 뿐이다. 계좌를 적어 두고 입금 통지를 기다린다.
            p.setBankName(params.get("BANKNAME"));
            p.setAccountNo(params.get("ACCOUNTNO"));
            p.setDepositEndDate(params.get("DEPOSITENDDATE"));
            repo.save(p);
            log.info("게임 가상계좌 발급 order={} bank={}", orderNo, p.getBankName());
            return true;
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
        p.setCardName(params.get("CARDNAME") != null && !params.get("CARDNAME").isBlank() ? params.get("CARDNAME") : params.get("BANKNAME"));
        p.setPaidAt(LocalDateTime.now());
        repo.save(p);
        grant(p);
        log.info("게임 결제 승인 order={} method={} amount={} 지급={}", orderNo, payMethod, notified, p.getGrantedAt() != null);
        return true;
    }

    /**
     * 가상계좌 은행 측 취소 통보(VACCOUNTCANCEL). 입금 전이면 실패로, 입금 뒤(지급됨)면 사유만 적어 관리자가 확인하게 둔다.
     * @return 우리 거래를 찾았으면 true
     */
    public boolean handleVaccountCancel(Map<String, String> params) {
        String daoutrx = params.get("DAOUTRX");
        String orderNo = params.get("ORDERNO");
        GamePayment p = (daoutrx == null || daoutrx.isBlank() ? java.util.Optional.<GamePayment>empty() : repo.findByDaoutrx(daoutrx))
                .or(() -> orderNo == null || orderNo.isBlank() ? java.util.Optional.empty() : repo.findByOrderNo(orderNo))
                .orElse(null);
        if (p == null) {
            return false;
        }
        if (p.getStatus() == GamePayStatus.READY) {
            p.setStatus(GamePayStatus.FAILED);
            p.setFailReason("은행 측 가상계좌 취소 통보");
        } else if (p.getStatus() == GamePayStatus.PAID) {
            p.setSyncError(cut("은행 측 가상계좌 취소 통보 — 지급된 별·이용권 회수 여부 확인 필요"));
        }
        repo.save(p);
        log.warn("게임 가상계좌 취소 통보 order={} daoutrx={} status={}", p.getOrderNo(), daoutrx, p.getStatus());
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
     * 환불. 게임 서버가 계산한 금액만큼만 취소를 하고, 그 결과를 게임 서버 장부에 적는다.
     * 결제 금액보다 많이, 또는 두 번 환불하지 않는다. 가상계좌는 취소 API 가 없어 계좌로 돌려준 뒤 '환불 반영'만 한다.
     */
    public GamePayment refund(Long id) {
        if (!cancelling.add(id)) {
            throw new KiwoomCancelUnknownException("이미 취소를 처리하고 있습니다. 잠시 뒤에 다시 확인해 주세요.", null);
        }
        try {
            return doRefund(id);
        } finally {
            cancelling.remove(id);
        }
    }

    /** 지금 취소 요청이 나가 있는 결제. 같은 결제를 겹쳐 취소하지 않게 한다. */
    private final java.util.Set<Long> cancelling = java.util.concurrent.ConcurrentHashMap.newKeySet();

    private GamePayment doRefund(Long id) {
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
        if (Method.VACCOUNT.name().equals(p.getPayMethod())) {
            throw new IllegalArgumentException("가상계좌(무통장) 결제는 카드 취소가 없습니다. 고객 계좌로 " + won
                    + "원을 송금한 뒤 '환불 반영'을 눌러 주세요.");
        }
        try {
            kiwoom.cancel(Method.cancelNameOf(p.getPayMethod()), p.getDaoutrx(), won, "고객 환불");
        } catch (IllegalStateException e) { // 상태는 바꾸지 않고, 관리자 화면에서 볼 수 있게 사유만 적는다
            boolean unknown = e instanceof KiwoomCancelUnknownException;
            log.error("게임 결제 취소 {} order={} method={} daoutrx={}: {}", unknown ? "결과 모름" : "실패",
                    p.getOrderNo(), p.getPayMethod(), p.getDaoutrx(), e.getMessage());
            p.setSyncError(cut((unknown ? "취소 결과 확인 필요: " : "취소 실패: ") + e.getMessage()));
            repo.save(p);
            throw e;
        }
        p.setStatus(GamePayStatus.REFUNDED);
        p.setRefundedAmount(won);
        p.setRefundedStars(stars);
        p.setRefundedAt(LocalDateTime.now());
        repo.save(p);
        log.info("게임 결제 환불 order={} won={} stars={}", p.getOrderNo(), won, stars);
        return syncRefund(p);
    }

    /**
     * 청약철회(보호자가 게임 우편함에서). 게임 서버가 '받기 전 우편 · 7일 안'을 확인하고 우편을 잠근 뒤 부른다.
     * 금액은 refund 와 같이 게임 서버가 계산한다(받지 않은 우편은 전액). 가상계좌는 송금이 필요해 여기서는 받지 않는다.
     */
    public GamePayment withdraw(String orderNo) {
        GamePayment p = repo.findByOrderNo(orderNo == null ? "" : orderNo)
                .orElseThrow(() -> new IllegalArgumentException("없는 주문이에요."));
        if (Method.VACCOUNT.name().equals(p.getPayMethod())) {
            throw new IllegalArgumentException("무통장(가상계좌)으로 결제한 것은 계좌로 돌려드려야 해서 고객센터로 알려 주세요.");
        }
        log.info("게임 청약철회 요청 order={}", orderNo);
        return refund(p.getId());
    }

    /**
     * 카드 취소는 끝났는데 게임 서버 반영이 안 됐을 때 다시 보낸다(게임 서버가 한 번만 적는다).
     * 가상계좌 주문은 송금을 마친 관리자가 이걸로 환불을 적는다.
     */
    public GamePayment resyncRefund(Long id) {
        GamePayment p = find(id);
        if (p.getStatus() == GamePayStatus.PAID && Method.VACCOUNT.name().equals(p.getPayMethod())) {
            Map<String, Object> q = refundQuote(id);
            int won = (int) q.get("won");
            if (won <= 0) {
                throw new IllegalArgumentException(String.valueOf(q.get("reason")));
            }
            p.setStatus(GamePayStatus.REFUNDED);
            p.setRefundedAmount(won);
            p.setRefundedStars((int) q.get("stars"));
            p.setRefundedAt(LocalDateTime.now());
            repo.save(p);
            return syncRefund(p);
        }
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
