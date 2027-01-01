package com.storyai.backend.coin;

import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.domain.coinpay.CoinPayStatus;
import com.storyai.backend.domain.coinpay.CoinPayment;
import com.storyai.backend.domain.coinpay.CoinPaymentRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 코인레이더 결제 주소.
 * - POST /api/coin/pay/prepare : 코인 서버만 부른다(코인 서버 키로 한 서명). 서명이 틀리면 없는 주소처럼 404.
 * - GET  /api/coin/pay/status  : 코인 서버가 지급 전에 승인 여부·금액을 확인한다.
 * - POST /api/coin/refund-request : 코인 서버가 서명해 보낸 충전금 환불 요청 → 담당자 메일(storyai.coin.refund-mail).
 * - /api/admin/coin-payments…  : 관리자용 결제 목록 · 전액 환불.
 */
@RestController
@RequiredArgsConstructor
public class CoinPayController {

    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");

    private final CoinPayService service;
    private final CoinPaymentRepository repo;
    private final AdminGuard adminGuard;
    private final CoinRefundMail refundMail;

    public record PrepareRequest(String orderNo, String login, String product, Integer amount, String type, String method,
                                 Long ts, String signature) {
    }

    @PostMapping("/api/coin/pay/prepare")
    public ResponseEntity<Map<String, Object>> prepare(@RequestBody PrepareRequest req) {
        int amount = req.amount() == null ? -1 : req.amount();
        if (req.ts() == null || !service.signatureOk(req.orderNo(), req.login(), req.product(), amount, req.ts(),
                req.signature(), System.currentTimeMillis() / 1000)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        try {
            return ResponseEntity.ok(service.prepare(req.orderNo(), req.login(), req.product(), amount, req.type(), req.method()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad", "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", "off", "message", e.getMessage()));
        }
    }

    public record RefundRequest(String reqNo, String login, Integer amount, Long ts, String signature, String detail) {
    }

    /** 코인 서버가 회원의 충전금 환불 요청을 알린다 → 담당자 메일. 서명이 틀리면 없는 주소처럼 404. */
    @PostMapping("/api/coin/refund-request")
    public ResponseEntity<Map<String, Object>> refundRequest(@RequestBody RefundRequest req) {
        String r = refundMail.send(req.reqNo(), req.login(), req.amount() == null ? -1 : req.amount(),
                req.ts() == null ? 0 : req.ts(), req.signature(), req.detail());
        return switch (r) {
            case "sent", "dup" -> ResponseEntity.ok(Map.of("ok", true));
            case "bad-sign" -> ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
            case "bad" -> ResponseEntity.badRequest().body(Map.of("error", "bad"));
            default -> ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", r));
        };
    }

    @GetMapping("/api/coin/pay/status")
    public Map<String, Object> status(@RequestParam String orderNo) {
        return service.status(orderNo);
    }

    @GetMapping("/api/admin/coin-payments")
    public List<Map<String, Object>> list(Authentication auth) {
        adminGuard.require(auth);
        List<Map<String, Object>> out = new ArrayList<>();
        for (CoinPayment p : repo.findAll(PageRequest.of(0, 200, Sort.by(Sort.Direction.DESC, "id")))) {
            if (p.getStatus() != CoinPayStatus.READY) { // 결제창만 열고 끝내지 않은 주문은 목록에서 뺀다
                out.add(view(p));
            }
        }
        return out;
    }

    @PostMapping("/api/admin/coin-payments/{id}/refund")
    public Map<String, Object> refund(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        try {
            return view(service.refund(id));
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    /** 상점관리자에서 직접 취소한 접수 건을 장부에 적는다. */
    @PostMapping("/api/admin/coin-payments/{id}/refund-sync")
    public Map<String, Object> refundSync(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        try {
            return view(service.markRefunded(id));
        } catch (IllegalArgumentException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    public static Map<String, Object> view(CoinPayment p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("orderNo", p.getOrderNo());
        m.put("login", p.getLogin());
        m.put("product", CoinProduct.labelOf(p.getProduct()));
        m.put("amount", p.getAmount());
        m.put("status", p.getStatus().name());
        m.put("paidAt", p.getPaidAt() == null ? null : p.getPaidAt().format(DT));
        m.put("notified", p.getNotifiedAt() != null);
        m.put("refundedAt", p.getRefundedAt() == null ? null : p.getRefundedAt().format(DT));
        m.put("method", p.getPayMethod());
        m.put("cardName", p.getCardName());
        m.put("refundRequestedAt", p.refundPending() ? p.getRefundRequestedAt().format(DT) : null);
        m.put("note", p.refundPending() ? p.getRefundNote() : p.getFailReason());
        return m;
    }
}
