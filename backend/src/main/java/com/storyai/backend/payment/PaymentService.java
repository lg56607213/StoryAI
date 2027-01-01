package com.storyai.backend.payment;

import com.storyai.backend.domain.payment.Payment;
import com.storyai.backend.domain.payment.PaymentRepository;
import com.storyai.backend.domain.payment.PaymentStatus;
import com.storyai.backend.domain.videojob.BookPhase;
import com.storyai.backend.domain.videojob.OutputType;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import com.storyai.backend.payment.KiwoomLink.Method;
import com.storyai.backend.pricing.Pricing;
import com.storyai.backend.workflow.WorkflowEngine;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 결제 오케스트레이션(키움페이 페이지 링크).
 * - prepare: 주문 금액을 서버에서 확정하고 결제창(결제수단별 JSP)에 보낼 항목을 만든다.
 * - handleNotify: DB처리URL 로 온 결제 성공을 금액 검증·중복 방지 후 확정하고 전체 생성을 시작한다.
 *   가상계좌는 계좌 발급(VACCOUNTISSUE) → 입금(VACCOUNT) 두 번 온다. 은행 쪽 취소(VACCOUNTCANCEL)도 받는다.
 * - cancel: 승인 취소(취소 API 연동키가 있을 때).
 * 금액은 절대 클라이언트를 믿지 않고 Pricing으로 서버 계산한다.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class PaymentService {

    private final KiwoomPayClient kiwoom;
    private final PaymentRepository paymentRepository;
    private final VideoJobRepository videoJobRepository;
    private final WorkflowEngine workflowEngine;
    private final CouponService couponService;
    private final com.storyai.backend.game.GamePayService gamePayService;
    private final com.storyai.backend.coin.CoinPayService coinPayService;

    /** 결제 성공 후 고객이 돌아올 프론트 주소(성공/실패/취소). */
    @Value("${storyai.frontend-url:http://localhost:5173}")
    private String frontendUrl;

    /** 결제 UI 노출 여부(provider=kiwoom). CPID 없어도 심사용 결제화면은 보여줄 수 있다. */
    public boolean isEnabled() {
        return kiwoom.uiEnabled();
    }

    /** 실제 결제 요청 가능(CPID까지 설정). */
    public boolean isReady() {
        return kiwoom.isConfigured();
    }

    /** 화면에 보여 줄 결제수단 목록 [{code,label}]. 카드는 D/K 구분 없이 "CARD" 로 보여 준다. */
    public List<Map<String, String>> methods() {
        return kiwoom.methods().stream()
                .map(m -> Map.of("code", m.isCard() ? "CARD" : m.name(), "label", m.label()))
                .toList();
    }

    public boolean isLive() {
        return kiwoom.isLive();
    }

    /**
     * 결제창 요청용 파라미터를 만든다. 결제금액은 서버에서 계산(Pricing)한다.
     * 반환 맵: action(결제창 주소) + fields(POST 항목) + method/popup(화면용).
     */
    @Transactional
    public Map<String, Object> prepare(Long jobId, String type, String couponCode, String methodCode) {
        VideoJob job = videoJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("주문을 찾을 수 없습니다: " + jobId));
        if (job.getOutputType() != OutputType.BOOK) {
            throw new IllegalArgumentException("책 주문만 결제할 수 있습니다.");
        }
        Integer base = Pricing.priceKrw(job);
        if (base == null || base <= 0) {
            throw new IllegalArgumentException("결제 금액을 계산할 수 없습니다. 구매 유형·페이지 수를 확인해 주세요.");
        }
        // 쿠폰 적용(있으면). 서버에서 다시 검증해 금액을 확정한다(클라이언트 신뢰 금지).
        var coupon = couponService.validate(couponCode).orElse(null);
        int amount = coupon != null ? coupon.applyTo(base) : base;
        if (amount <= 0) {
            throw new IllegalArgumentException("0원 주문은 결제창이 아니라 '무료로 받기'로 진행됩니다.");
        }
        if (!kiwoom.isConfigured()) {
            throw new IllegalStateException("결제가 아직 활성화되지 않았습니다. (PG 심사/설정 완료 후 가능)");
        }
        Method method = kiwoom.resolve(methodCode);
        boolean mobile = !"P".equalsIgnoreCase(type); // 기본 모바일

        String orderNo = "TH" + jobId + "-" + shortStamp(); // 유일 주문번호

        // 결제 레코드 생성(READY). amount=쿠폰 적용된 최종 금액.
        Payment payment = Payment.builder()
                .videoJobId(jobId)
                .orderNo(orderNo)
                .amount(amount)
                .originalAmount(base)
                .couponCode(coupon != null ? coupon.getCode() : null)
                .payMethod(method.name())
                .status(PaymentStatus.READY)
                .build();
        paymentRepository.save(payment);

        // 결제창 POST 항목. HOME/FAIL/CLOSE는 결제창에서 돌아올 프론트 주소. 가상계좌는 발급만 된 상태로 돌아온다.
        String frontBase = frontendUrl.replaceAll("/+$", "");
        String home = frontBase + "/pay/return?job=" + jobId + (method == Method.VACCOUNT ? "&vacct=1" : "");
        KiwoomLink.Order order = new KiwoomLink.Order(
                orderNo, amount,
                kiwoom.productType(job.isPhysicalBookRequested()), // 1:디지털 2:실물(상점 등록과 일치해야 함)
                productName(job),
                job.getPurchaseType() == null ? "BOOK" : job.getPurchaseType(),
                job.getRequesterEmail() == null ? ("job" + jobId) : job.getRequesterEmail(),
                job.getRecipientName() == null ? "" : job.getRecipientName(),
                job.getDeliveryEmail() == null ? "" : job.getDeliveryEmail(),
                home,
                frontBase + "/pay/fail?job=" + jobId,
                frontBase + "/pay/cancel?job=" + jobId);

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

    /**
     * DB처리URL: 키움페이가 보낸 결제 결과(GET). 게임 주문(GS/GP)은 게임 쪽으로 넘긴다.
     * @return 정상 처리되면 true(호출부가 <RESULT>SUCCESS</RESULT> 응답).
     */
    @Transactional
    public boolean handleNotify(Map<String, String> params) {
        String payMethod = upper(params.get("PAYMETHOD"));
        String orderNo = params.get("ORDERNO");
        String cpid = params.get("CPID");
        if (cpid != null && !cpid.isBlank() && !cpid.trim().equals(kiwoom.cpid())) {
            log.warn("결제 통지: 다른 상점 CPID (order={})", orderNo);
            return false;
        }
        if ("VACCOUNTCANCEL".equals(payMethod)) {
            return handleVaccountCancel(params);
        }
        if (payMethod.endsWith("CANCEL")) { // 결제 취소 통지: 승인으로 다루면 안 된다
            return handleCancelNotify(params);
        }
        if (orderNo == null || orderNo.isBlank()) {
            log.warn("결제 통지에 ORDERNO 없음: {}", params.keySet());
            return false;
        }
        // 게임 결제(별 충전 GS… · 이야기 이용권 GP…)는 같은 통지 주소로 오므로 주문번호로 갈라 넘긴다.
        if (com.storyai.backend.game.GamePayService.isGameOrder(orderNo)) {
            return gamePayService.handleNotify(params);
        }
        // 코인레이더 결제(이용권 CW… · AI 충전 CC…)도 같은 통지 주소로 온다.
        if (com.storyai.backend.coin.CoinPayService.isCoinOrder(orderNo)) {
            return coinPayService.handleNotify(params);
        }
        Payment payment = paymentRepository.findByOrderNo(orderNo).orElse(null);
        if (payment == null) {
            log.warn("결제 통지: 알 수 없는 주문번호 {}", orderNo);
            return false;
        }
        if ("VACCOUNTISSUE".equals(payMethod)) {
            // 계좌가 발급됐을 뿐 아직 돈은 안 들어왔다. 계좌를 적어 두고(화면·이메일 안내용) 성공으로 답한다.
            payment.setBankName(params.get("BANKNAME"));
            payment.setAccountNo(params.get("ACCOUNTNO"));
            payment.setReceiverName(params.get("RECEIVERNAME"));
            payment.setDepositEndDate(params.get("DEPOSITENDDATE"));
            paymentRepository.save(payment);
            log.info("가상계좌 발급 order={} bank={}", orderNo, payment.getBankName());
            return true;
        }
        // 재통지 중복 방지: 이미 PAID면 성공 응답만 하고 재처리하지 않는다(거래번호 기준으로도 본다).
        String daoutrx = params.get("DAOUTRX");
        if (payment.getStatus() == PaymentStatus.PAID) {
            return true;
        }
        if (daoutrx != null && !daoutrx.isBlank()
                && paymentRepository.findByDaoutrx(daoutrx).filter(p -> p.getStatus() == PaymentStatus.PAID).isPresent()) {
            return true;
        }
        // 금액 검증(필수): 결제창 요청 금액과 통지 금액 일치 확인.
        int notified = parseInt(params.get("AMOUNT"));
        if (notified != payment.getAmount()) {
            log.error("결제 금액 불일치 order={} 요청={} 통지={}", orderNo, payment.getAmount(), notified);
            payment.markFailed("금액 불일치: 요청 " + payment.getAmount() + " / 통지 " + notified);
            paymentRepository.save(payment);
            return false;
        }

        payment.markPaid(daoutrx, params.get("AUTHNO"), cardOrBank(params), params.get("CARDCODE"));
        paymentRepository.save(payment);
        if (payment.getCouponCode() != null) {
            couponService.redeem(payment.getCouponCode()); // 쿠폰 사용 횟수 반영
        }

        // 결제 완료 → 전체 생성 시작(미리보기 이후 PAGE_ILLUSTRATION부터).
        VideoJob job = videoJobRepository.findById(payment.getVideoJobId()).orElse(null);
        if (job != null && job.getBookPhase() != BookPhase.FULL) {
            job.setPaidAt(payment.getPaidAt());
            job.startFullGeneration(job.getPurchaseType(), job.getDeliveryEmail());
            videoJobRepository.save(job);
            workflowEngine.start(job.getId());
        }
        log.info("결제 승인 처리 완료 order={} method={} daoutrx={} amount={}", orderNo, payMethod, daoutrx, notified);
        return true;
    }

    /** 가상계좌 은행 측 취소(드묾). 거래번호로 찾아 취소로 적는다. 주문번호는 올 수도, 안 올 수도 있다. */
    private boolean handleCancelNotify(Map<String, String> params) {
        if (gamePayService.handleCancelNotify(params) || coinPayService.handleCancelNotify(params)) {
            return true;
        }
        String daoutrx = params.get("DAOUTRX");
        boolean book = daoutrx != null && !daoutrx.isBlank() && paymentRepository.findByDaoutrx(daoutrx).isPresent();
        // 책 주문은 제작이 시작됐을 수 있어 자동으로 바꾸지 않는다
        log.warn("결제 취소 통지 daoutrx={} amount={} — {}", daoutrx, params.get("AMOUNT"),
                book ? "책 주문, 관리자 확인 필요" : "모르는 거래");
        return book;
    }

    private boolean handleVaccountCancel(Map<String, String> params) {
        String daoutrx = params.get("DAOUTRX");
        String orderNo = params.get("ORDERNO");
        if (orderNo != null && com.storyai.backend.game.GamePayService.isGameOrder(orderNo)) {
            return gamePayService.handleVaccountCancel(params);
        }
        Payment payment = (daoutrx == null || daoutrx.isBlank() ? java.util.Optional.<Payment>empty()
                : paymentRepository.findByDaoutrx(daoutrx))
                .or(() -> orderNo == null || orderNo.isBlank() ? java.util.Optional.empty() : paymentRepository.findByOrderNo(orderNo))
                .orElse(null);
        if (payment == null) {
            // 우리 쪽에 없는 거래면 게임 쪽 거래번호일 수 있다
            if (daoutrx != null && !daoutrx.isBlank() && gamePayService.handleVaccountCancel(params)) {
                return true;
            }
            log.warn("가상계좌 취소 통지: 모르는 거래 daoutrx={} order={}", daoutrx, orderNo);
            return false;
        }
        if (payment.getStatus() != PaymentStatus.CANCELED) {
            payment.markCanceled();
            payment.setFailReason("은행 측 가상계좌 취소 통보");
            paymentRepository.save(payment);
            log.warn("가상계좌 취소 통보 order={} daoutrx={} — 제작이 시작됐다면 확인 필요", payment.getOrderNo(), daoutrx);
        }
        return true;
    }

    /** 주문의 최근 결제 상태(화면용). 가상계좌면 입금 계좌도 준다. */
    @Transactional(readOnly = true)
    public Map<String, Object> orderInfo(Long jobId) {
        Map<String, Object> out = new LinkedHashMap<>();
        Payment p = paymentRepository.findByVideoJobIdOrderByCreatedAtDesc(jobId).stream().findFirst().orElse(null);
        if (p == null) {
            out.put("status", "NONE");
            return out;
        }
        out.put("status", p.getStatus().name());
        out.put("method", p.getPayMethod());
        out.put("label", Method.of(p.getPayMethod()).map(Method::label).orElse(p.getPayMethod()));
        out.put("amount", p.getAmount());
        if (p.getAccountNo() != null) {
            Map<String, Object> v = new LinkedHashMap<>();
            v.put("bankName", p.getBankName());
            v.put("accountNo", p.getAccountNo());
            v.put("receiverName", p.getReceiverName());
            v.put("depositEndDate", p.getDepositEndDate());
            out.put("vaccount", v);
        }
        return out;
    }

    /**
     * 쿠폰 확인: 이 주문에 쿠폰을 적용하면 할인율·최종금액이 얼마인지 알려준다(실제 적용은 결제/무료 시).
     */
    @Transactional(readOnly = true)
    public Map<String, Object> checkCoupon(Long jobId, String code) {
        VideoJob job = videoJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("주문을 찾을 수 없습니다: " + jobId));
        int base = orZero(Pricing.priceKrw(job));
        var coupon = couponService.validate(code).orElse(null);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("valid", coupon != null);
        out.put("originalAmount", base);
        if (coupon == null) {
            out.put("discountPercent", 0);
            out.put("finalAmount", base);
            out.put("message", code == null || code.isBlank() ? "" : "사용할 수 없는 쿠폰이에요.");
        } else {
            int fin = coupon.applyTo(base);
            out.put("discountPercent", coupon.getDiscountPercent());
            out.put("finalAmount", fin);
            out.put("free", fin <= 0);
            out.put("message", coupon.getDiscountPercent() + "% 할인 적용!" + (fin <= 0 ? " (무료)" : ""));
        }
        return out;
    }

    /**
     * 무료 주문(0원): 100% 쿠폰 등으로 최종 금액이 0원일 때만 결제 없이 전체 생성을 시작한다.
     * 쿠폰이 없거나 0원이 아니면 거부한다.
     */
    @Transactional
    public VideoJob freeOrder(Long jobId, String couponCode) {
        VideoJob job = videoJobRepository.findById(jobId)
                .orElseThrow(() -> new IllegalArgumentException("주문을 찾을 수 없습니다: " + jobId));
        if (job.getOutputType() != OutputType.BOOK) {
            throw new IllegalArgumentException("책 주문만 처리할 수 있습니다.");
        }
        int base = orZero(Pricing.priceKrw(job));
        var coupon = couponService.validate(couponCode)
                .orElseThrow(() -> new IllegalArgumentException("사용할 수 없는 쿠폰이에요."));
        int fin = coupon.applyTo(base);
        if (fin > 0) {
            throw new IllegalArgumentException("이 쿠폰은 전액 할인이 아니에요. 남은 금액은 결제가 필요합니다.");
        }
        // 무료 결제 레코드(PAID) 기록 + 쿠폰 사용 처리.
        Payment payment = Payment.builder()
                .videoJobId(jobId)
                .orderNo("FREE" + jobId + "-" + shortStamp())
                .amount(0)
                .originalAmount(base)
                .couponCode(coupon.getCode())
                .payMethod("FREE")
                .status(PaymentStatus.PAID)
                .build();
        payment.setPaidAt(java.time.LocalDateTime.now());
        paymentRepository.save(payment);
        couponService.redeem(coupon.getCode());

        if (job.getBookPhase() != BookPhase.FULL) {
            job.setPaidAt(payment.getPaidAt());
            job.startFullGeneration(job.getPurchaseType(), job.getDeliveryEmail());
            videoJobRepository.save(job);
            workflowEngine.start(job.getId());
        }
        job.getStoryCharacters().size(); // 응답 매핑 전 lazy 컬렉션 초기화
        return job;
    }

    private int orZero(Integer v) {
        return v == null ? 0 : v;
    }

    /** 승인 취소(전체 또는 부분). 취소 API 연동키가 없으면 예외(상점관리자에서 취소). */
    @Transactional
    public void cancel(Long jobId, Integer amount, String reason) {
        Payment payment = paymentRepository.findByVideoJobIdOrderByCreatedAtDesc(jobId).stream()
                .filter(p -> p.getStatus() == PaymentStatus.PAID)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("취소할 결제 내역이 없습니다."));
        if ("FREE".equals(payment.getPayMethod())) {
            throw new IllegalArgumentException("무료(쿠폰) 주문은 취소할 결제가 없습니다.");
        }
        int cancelAmount = (amount == null || amount <= 0) ? payment.getAmount() : amount;
        kiwoom.cancel(Method.cancelNameOf(payment.getPayMethod()), payment.getDaoutrx(), cancelAmount, reason);
        payment.markCanceled();
        paymentRepository.save(payment);
        log.info("결제 취소 완료 job={} daoutrx={} amount={}", jobId, payment.getDaoutrx(), cancelAmount);
    }

    // ---------- 내부 ----------

    private String productName(VideoJob job) {
        String title = job.getGeneratedTitle() != null ? job.getGeneratedTitle() : "우리 아이 동화책";
        String suffix = job.isPhysicalBookRequested() ? " (실물+PDF+영상)"
                : job.isVideoIncluded() ? " (PDF+영상)" : " (PDF)";
        String name = title + suffix;
        return name.length() > 50 ? name.substring(0, 50) : name;
    }

    /** 통지에서 결제처 이름: 카드면 카드사, 계좌이체면 은행, 휴대폰이면 번호 앞자리. */
    static String cardOrBank(Map<String, String> params) {
        String s = params.get("CARDNAME");
        if (s == null || s.isBlank()) {
            s = params.get("BANKNAME");
        }
        if ((s == null || s.isBlank()) && params.get("MOBILENO") != null) {
            String n = params.get("MOBILENO");
            s = "휴대폰 " + (n.length() > 4 ? n.substring(0, 3) + "****" + n.substring(n.length() - 2) : n);
        }
        return s;
    }

    private static String upper(String s) {
        return s == null ? "" : s.trim().toUpperCase();
    }

    private int parseInt(String s) {
        try {
            return s == null ? -1 : Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    /** 짧은 유일 접미사(주문번호용). Date/random 미사용 환경 대비 nanoTime 기반. */
    private String shortStamp() {
        return Long.toString(System.nanoTime(), 36);
    }
}
