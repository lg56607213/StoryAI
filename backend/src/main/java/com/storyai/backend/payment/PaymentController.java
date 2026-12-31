package com.storyai.backend.payment;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.servlet.http.HttpServletRequest;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * 결제(키움페이 페이지 링크) 엔드포인트.
 * - GET  /api/pay/status              : 결제 사용 가능 여부 + 결제수단 목록
 * - POST /api/pay/kiwoom/prepare/{id} : 결제창 주소·항목 발급(?type=P|M&method=CARD|KAKAOPAY|NAVERPAY|SAMSUNGPAY|APPLEPAY|BANK|MOBILE|VACCOUNT&coupon=)
 * - GET/POST /api/pay/kiwoom/notify   : DB처리URL — 키움페이 서버가 결제 결과를 알린다(GET). 성공 시 <RESULT>SUCCESS</RESULT>
 *                                        상점관리자 → 고객지원 → 연동정보설정에 이 주소를 등록한다.
 * - GET  /api/pay/order/{id}          : 주문의 결제 상태(가상계좌 입금 계좌 포함)
 * - POST /api/pay/kiwoom/cancel/{id}  : 승인 취소(관리자)
 */
@Slf4j
@RestController
@RequestMapping("/api/pay")
@RequiredArgsConstructor
public class PaymentController {

    private static final String SUCCESS = "<html><body><RESULT>SUCCESS</RESULT></body></html>";
    private static final String FAIL = "<html><body><RESULT>FAIL</RESULT></body></html>";

    private final PaymentService paymentService;
    private final KiwoomPayClient kiwoom;
    private final com.storyai.backend.auth.AdminGuard adminGuard;
    private final com.storyai.backend.identity.IdentityService identityService;

    @GetMapping("/status")
    public Map<String, Object> status() {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("enabled", paymentService.isEnabled()); // 결제 화면 노출
        out.put("ready", paymentService.isReady());     // 실제 결제 가능(CPID 설정됨)
        out.put("live", paymentService.isLive());       // 운영 결제창인지(테스트면 false)
        out.put("methods", paymentService.methods());
        return out;
    }

    /** 결제창을 열기 위한 파라미터를 발급한다(금액은 서버에서 확정, 쿠폰 적용). */
    @PostMapping("/kiwoom/prepare/{id}")
    public Map<String, Object> prepare(@PathVariable Long id,
                                       @RequestParam(name = "type", defaultValue = "M") String type,
                                       @RequestParam(name = "method", required = false) String method,
                                       @RequestParam(name = "coupon", required = false) String coupon,
                                       org.springframework.security.core.Authentication auth) {
        // 본인인증 스위치가 켜져 있으면, 로그인한 사람은 인증을 마친 뒤에만 결제할 수 있다(꺼져 있으면 아무 일도 없다).
        if (identityService.siteMustVerify(auth)) {
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.FORBIDDEN, "본인인증을 먼저 해 주세요.");
        }
        return paymentService.prepare(id, type, coupon, method);
    }

    /** 주문의 결제 상태(결제창에서 돌아온 화면이 가상계좌 번호를 보여 줄 때 쓴다). */
    @GetMapping("/order/{id}")
    public Map<String, Object> order(@PathVariable Long id) {
        return paymentService.orderInfo(id);
    }

    /** 쿠폰 확인: 이 주문에 쿠폰 적용 시 할인율·최종금액을 미리 알려준다. */
    @PostMapping("/coupon/check/{id}")
    public Map<String, Object> checkCoupon(@PathVariable Long id, @RequestBody CouponRequest req) {
        return paymentService.checkCoupon(id, req == null ? null : req.code());
    }

    /** 무료 주문(0원): 100% 쿠폰 등으로 최종 0원일 때만 결제 없이 전체 생성 시작. */
    @PostMapping("/free/{id}")
    public com.storyai.backend.job.dto.VideoJobResponse free(@PathVariable Long id,
                                                             @RequestBody CouponRequest req) {
        return com.storyai.backend.job.dto.VideoJobResponse.from(
                paymentService.freeOrder(id, req == null ? null : req.code()));
    }

    public record CouponRequest(String code) {
    }

    /**
     * 결제 결과 통지(키움페이 통신서버가 호출, 매뉴얼상 GET — POST 도 받는다).
     * 키움페이 서버 IP 가 아니면 거절한다. 금액 검증·중복 방지 후 성공이면 반드시 <RESULT>SUCCESS</RESULT>를 응답해야
     * 정상 거래로 인지된다(아니면 3분마다 1시간 동안 재통지).
     */
    @RequestMapping(value = "/kiwoom/notify", method = {RequestMethod.GET, RequestMethod.POST},
            produces = MediaType.TEXT_HTML_VALUE)
    public ResponseEntity<String> notify(HttpServletRequest request) {
        String ip = clientIp(request);
        Map<String, String> params = new LinkedHashMap<>();
        request.getParameterMap().forEach((k, v) -> params.put(k, v.length > 0 ? v[0] : ""));
        if (!kiwoom.notifyIpAllowed(ip)) {
            log.warn("결제 통지 거절: 허용되지 않은 IP {} (order={})", ip, params.get("ORDERNO"));
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(FAIL);
        }
        boolean ok;
        try {
            ok = paymentService.handleNotify(params);
        } catch (Exception e) {
            log.error("결제 통지 처리 오류: {}", e.getMessage(), e);
            ok = false;
        }
        log.info("결제 통지 ip={} method={} order={} daoutrx={} amount={} → {}", ip, params.get("PAYMETHOD"),
                params.get("ORDERNO"), params.get("DAOUTRX"), params.get("AMOUNT"), ok ? "SUCCESS" : "FAIL");
        return ResponseEntity.ok(ok ? SUCCESS : FAIL);
    }

    /** 승인 취소(관리자). amount 미지정 시 전액 취소. */
    @PostMapping("/kiwoom/cancel/{id}")
    public Map<String, Object> cancel(@PathVariable Long id, @RequestBody(required = false) CancelRequest req,
                                      org.springframework.security.core.Authentication auth) {
        adminGuard.require(auth);
        Integer amount = req != null ? req.amount() : null;
        String reason = req != null ? req.reason() : null;
        paymentService.cancel(id, amount, reason);
        return Map.of("canceled", true);
    }

    public record CancelRequest(Integer amount, String reason) {
    }

    /** 프록시(Railway) 뒤라 X-Forwarded-For 의 첫 주소가 실제 호출자. */
    static String clientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
