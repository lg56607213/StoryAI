package com.storyai.backend.game;

import com.storyai.backend.admin.GameAdminClient;
import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.payment.KiwoomCancelUnknownException;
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
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 게임 결제 주소.
 * - POST /api/game/pay/prepare : 게임 서버만 부른다(서버끼리 쓰는 비밀 값). 값이 틀리면 없는 주소처럼 404.
 * - /api/admin/game-payments…  : 관리자 화면의 게임 결제 목록 · 다시 지급 · 환불.
 */
@RestController
@RequiredArgsConstructor
public class GamePayController {

    /** 취소가 확실히 안 됐을 때 고객에게 보이는 말. 키움페이 답은 관리자 목록의 비고와 기록에만 남긴다. */
    private static final String WITHDRAW_FAILED = "결제 취소가 아직 안 됐어요. 별은 우편함에 그대로 있어요. 고객센터로 알려 주시면 확인해서 돌려드릴게요.";


    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");

    private final GamePayService service;
    private final GamePaymentRepository repo;
    private final GameAdminClient gameAdminClient;
    private final AdminGuard adminGuard;

    /** method: CARD(기본)·KAKAOPAY·NAVERPAY·SAMSUNGPAY·APPLEPAY·BANK(·MOBILE·VACCOUNT) — 보호자가 고른 결제수단. */
    public record PrepareRequest(String orderNo, String login, String product, Integer amount, String name, String type,
                                 String method) {
    }

    @PostMapping("/api/game/pay/prepare")
    public ResponseEntity<Map<String, Object>> prepare(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody PrepareRequest req) {
        String bearer = authorization == null ? null : authorization.replaceFirst("(?i)^Bearer\\s+", "");
        if (!gameAdminClient.tokenMatches(bearer)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        try {
            return ResponseEntity.ok(service.prepare(req.orderNo(), req.login(), req.product(),
                    req.amount() == null ? -1 : req.amount(), req.type(), req.method()));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad", "message", e.getMessage()));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", "off", "message", e.getMessage()));
        }
    }

    public record WithdrawRequest(String orderNo) {
    }

    /**
     * 청약철회: 보호자가 게임 우편함에서 '받기 전' 별 우편을 철회할 때 게임 서버가 부른다(서버끼리 쓰는 비밀 값).
     * 게임 서버가 받지 않은 우편인지 확인하고 우편을 잠근 뒤에만 부른다. 카드 취소 → 게임 장부 반영까지 refund 와 같다.
     * 400·409 = 취소가 확실히 안 됨(게임 서버가 잠금을 푼다), 그 밖의 실패는 결과를 알 수 없어 잠금을 그대로 둔다.
     */
    @PostMapping("/api/game/pay/withdraw")
    public ResponseEntity<Map<String, Object>> withdraw(
            @RequestHeader(value = "Authorization", required = false) String authorization,
            @RequestBody WithdrawRequest req) {
        String bearer = authorization == null ? null : authorization.replaceFirst("(?i)^Bearer\\s+", "");
        if (!gameAdminClient.tokenMatches(bearer)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "none"));
        }
        try {
            GamePayment p = service.withdraw(req.orderNo());
            // 202 = 환불을 접수했다. 취소는 나중에 되므로 게임 서버는 우편을 잠근 채 둔다.
            return ResponseEntity.status(p.refundPending() ? HttpStatus.ACCEPTED : HttpStatus.OK).body(view(p));
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().body(Map.of("error", "bad", "message", e.getMessage()));
        } catch (KiwoomCancelUnknownException e) { // 취소됐을 수 있다 — 게임 서버가 우편 잠금을 풀지 않게 409 로 답하지 않는다
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).body(Map.of("error", "unknown", "message", "취소 결과를 확인하고 있어요. 고객센터로 알려 주세요."));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", "cancel", "message", WITHDRAW_FAILED));
        }
    }

    @GetMapping("/api/admin/game-payments")
    public List<Map<String, Object>> list(Authentication auth) {
        adminGuard.require(auth);
        List<Map<String, Object>> out = new ArrayList<>();
        for (GamePayment p : repo.findAll(PageRequest.of(0, 200, Sort.by(Sort.Direction.DESC, "id")))) {
            if (p.getStatus() != GamePayStatus.READY) { // 결제창만 열고 끝내지 않은 주문은 목록에서 뺀다
                out.add(view(p));
            }
        }
        return out;
    }

    @PostMapping("/api/admin/game-payments/{id}/grant")
    public Map<String, Object> grant(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        return act(() -> service.regrant(id));
    }

    @GetMapping("/api/admin/game-payments/{id}/refund-quote")
    public Map<String, Object> quote(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        try {
            return service.refundQuote(id);
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/api/admin/game-payments/{id}/refund")
    public Map<String, Object> refund(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        return act(() -> service.refund(id));
    }

    @PostMapping("/api/admin/game-payments/{id}/refund-sync")
    public Map<String, Object> refundSync(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        return act(() -> service.resyncRefund(id));
    }

    private Map<String, Object> act(java.util.function.Supplier<GamePayment> job) {
        try {
            return view(job.get());
        } catch (IllegalArgumentException | IllegalStateException e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    public static Map<String, Object> view(GamePayment p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("orderNo", p.getOrderNo());
        m.put("login", p.getLogin());
        m.put("product", GameProduct.labelOf(p.getProduct()));
        m.put("amount", p.getAmount());
        m.put("status", p.getStatus().name());
        m.put("paidAt", p.getPaidAt() == null ? null : p.getPaidAt().format(DT));
        m.put("granted", p.getGrantedAt() != null);
        m.put("refundedAmount", p.refunded());
        m.put("refundedStars", p.getRefundedStars() == null ? 0 : p.getRefundedStars());
        m.put("refundedAt", p.getRefundedAt() == null ? null : p.getRefundedAt().format(DT));
        m.put("refundSynced", p.getStatus() != GamePayStatus.REFUNDED || p.getRefundSyncedAt() != null);
        m.put("method", p.getPayMethod());
        m.put("cardName", p.getCardName());
        m.put("vaccount", p.getAccountNo() == null ? null
                : (p.getBankName() == null ? "" : p.getBankName() + " ") + p.getAccountNo()
                  + (p.getDepositEndDate() == null ? "" : " (입금기한 " + p.getDepositEndDate() + ")"));
        m.put("refundRequestedAt", p.refundPending() ? p.getRefundRequestedAt().format(DT) : null);
        m.put("note", p.refundPending() ? p.getRefundNote() : p.getSyncError() != null ? p.getSyncError() : p.getFailReason());
        return m;
    }
}
