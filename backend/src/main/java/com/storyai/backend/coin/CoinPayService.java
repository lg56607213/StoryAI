package com.storyai.backend.coin;

import com.storyai.backend.domain.coinpay.CoinPayStatus;
import com.storyai.backend.domain.coinpay.CoinPayment;
import com.storyai.backend.domain.coinpay.CoinPaymentRepository;
import com.storyai.backend.payment.KiwoomLink;
import com.storyai.backend.payment.KiwoomLink.Method;
import com.storyai.backend.payment.KiwoomPayClient;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.X509EncodedKeySpec;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.regex.Pattern;

/**
 * 코인레이더 결제(7일 이용권 · AI 충전). 키움페이는 상점마다 통지 주소가 하나라서 책·게임 결제와 같은 통지 주소를 쓰고,
 * 주문번호 앞 글자(CW/CC)로 갈라 여기로 온다.
 * <ol>
 *   <li>prepare: 코인 서버가 서명해 보낸 주문을 받아 금액을 상품표로 다시 확인하고 결제창(페이지 링크) 값을 만든다.
 *       서명은 코인 서버만 가진 키(Ed25519)로 하고, 여기에는 공개키만 둔다 — 서버끼리 나눠 갖는 비밀 값이 없다.</li>
 *   <li>handleNotify: 승인 통지의 금액을 확인하고 PAID 로 바꾼 뒤 코인 서버에 "이 주문을 확인하라"고 알린다.
 *       알림이 실패해도 결제는 유효하다. 코인 서버는 status 조회로 PAID 를 직접 확인한 뒤에만 지급한다.</li>
 *   <li>refund: 전액 취소(취소 API). 이용권·충전금 회수는 코인 관리자 화면에서 따로 한다.</li>
 * </ol>
 */
@Slf4j
@Service
public class CoinPayService {

    private static final Pattern ORDER = Pattern.compile("^C[WC][0-9]{1,12}-[a-z0-9]{6,24}$");
    /** 서명에 든 시각과 지금의 차이 허용 범위(초). 가로챈 요청을 나중에 다시 보내는 것을 막는다. */
    private static final long SKEW_SEC = 300;

    private final KiwoomPayClient kiwoom;
    private final CoinPaymentRepository repo;
    private final String baseUrl;
    private final PublicKey signKey;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    @Autowired
    public CoinPayService(KiwoomPayClient kiwoom, CoinPaymentRepository repo,
                          @Value("${storyai.coin.base-url:https://www.coininvest.co.kr}") String baseUrl,
                          @Value("${storyai.coin.sign-public-key:}") String signPublicKey) {
        this.kiwoom = kiwoom;
        this.repo = repo;
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.signKey = parseKey(signPublicKey);
    }

    static PublicKey parseKey(String b64) {
        if (b64 == null || b64.isBlank()) {
            return null;
        }
        try {
            return KeyFactory.getInstance("Ed25519").generatePublic(new X509EncodedKeySpec(Base64.getDecoder().decode(b64.trim())));
        } catch (Exception e) {
            log.error("코인 결제 서명 공개키를 읽지 못했습니다: {}", e.getMessage());
            return null;
        }
    }

    public static boolean isCoinOrder(String orderNo) {
        return orderNo != null && (orderNo.startsWith("CW") || orderNo.startsWith("CC"));
    }

    /** 서명한 글. 코인 서버(app.api.billing)와 글자 하나까지 같아야 한다. */
    public static String signedText(String orderNo, String login, String product, int amount, long ts) {
        return orderNo + "|" + login + "|" + product + "|" + amount + "|" + ts;
    }

    /** 코인 서버가 보낸 요청인지. 공개키가 없거나, 시각이 오래됐거나, 서명이 틀리면 false. */
    public boolean signatureOk(String orderNo, String login, String product, int amount, long ts, String signatureB64, long nowSec) {
        if (signKey == null || signatureB64 == null || Math.abs(nowSec - ts) > SKEW_SEC) {
            return false;
        }
        try {
            Signature s = Signature.getInstance("Ed25519");
            s.initVerify(signKey);
            s.update(signedText(orderNo, login, product, amount, ts).getBytes(StandardCharsets.UTF_8));
            return s.verify(Base64.getDecoder().decode(signatureB64));
        } catch (Exception e) {
            return false;
        }
    }

    /** 결제창에 보낼 값. 금액은 상품표의 값이어야 하고, 주문번호는 상품 종류와 맞아야 한다. */
    public Map<String, Object> prepare(String orderNo, String login, String productCode, int amount, String type, String methodCode) {
        CoinProduct product = CoinProduct.of(productCode)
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
        if (method == Method.VACCOUNT) {
            throw new IllegalArgumentException("가상계좌(무통장)는 쓸 수 없습니다. 다른 결제수단을 골라 주세요.");
        }
        boolean mobile = !"P".equalsIgnoreCase(type);
        repo.save(CoinPayment.builder()
                .orderNo(orderNo).login(login).product(product.code()).amount(amount)
                .payMethod(method.name()).status(CoinPayStatus.READY).build());

        KiwoomLink.Order order = new KiwoomLink.Order(
                orderNo, amount,
                kiwoom.productType(false), // 디지털
                "코인레이더 " + product.label(),
                product.code(),
                login, "", "",
                baseUrl + "/subscribe?pay=done&order=" + orderNo,
                baseUrl + "/subscribe?pay=fail",
                baseUrl + "/subscribe?pay=cancel");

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
        CoinPayment p = repo.findByOrderNo(orderNo).orElse(null);
        if (p == null) {
            log.warn("코인 결제 통지: 알 수 없는 주문번호 {}", orderNo);
            return false;
        }
        if (p.getStatus() == CoinPayStatus.PAID || p.getStatus() == CoinPayStatus.REFUNDED) {
            if (p.getStatus() == CoinPayStatus.PAID && p.getNotifiedAt() == null) {
                tell(p); // 지난번에 알리지 못했으면 다시 알린다(코인 서버가 한 번만 지급한다)
            }
            return true;
        }
        int notified = parseInt(params.get("AMOUNT"));
        if (notified != p.getAmount()) {
            log.error("코인 결제 금액 불일치 order={} 요청={} 통지={}", orderNo, p.getAmount(), notified);
            p.setStatus(CoinPayStatus.FAILED);
            p.setFailReason("금액 불일치: 요청 " + p.getAmount() + " / 통지 " + notified);
            repo.save(p);
            return false;
        }
        p.setStatus(CoinPayStatus.PAID);
        p.setDaoutrx(params.get("DAOUTRX"));
        p.setAuthNo(params.get("AUTHNO"));
        p.setCardName(params.get("CARDNAME") != null && !params.get("CARDNAME").isBlank() ? params.get("CARDNAME") : params.get("BANKNAME"));
        p.setPaidAt(LocalDateTime.now());
        repo.save(p);
        tell(p);
        log.info("코인 결제 승인 order={} amount={} 알림={}", orderNo, notified, p.getNotifiedAt() != null);
        return true;
    }

    /** 코인 서버에 "이 주문을 확인하라"고 알린다. 비밀 값은 싣지 않는다 — 코인 서버가 status 로 직접 확인한다. */
    CoinPayment tell(CoinPayment p) {
        try {
            if (ping(p.getOrderNo())) {
                p.setNotifiedAt(LocalDateTime.now());
            }
        } catch (Exception e) {
            log.error("코인 서버 알림 실패 order={}: {}", p.getOrderNo(), e.getMessage());
        }
        return repo.save(p);
    }

    /** 코인 서버 알림(테스트에서 바꿔 끼운다). */
    protected boolean ping(String orderNo) throws Exception {
        HttpRequest req = HttpRequest.newBuilder(URI.create(baseUrl + "/api/billing/notify"))
                .timeout(Duration.ofSeconds(10))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString("{\"orderNo\":\"" + orderNo + "\"}"))
                .build();
        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        return res.statusCode() / 100 == 2;
    }

    /** 코인 서버가 지급 전에 확인하는 값. 주문번호는 추측할 수 없는 임의 값이라 따로 잠그지 않는다(개인 정보 없음). */
    public Map<String, Object> status(String orderNo) {
        CoinPayment p = repo.findByOrderNo(orderNo == null ? "" : orderNo).orElse(null);
        Map<String, Object> out = new LinkedHashMap<>();
        if (p == null) {
            out.put("status", "NONE");
            return out;
        }
        out.put("status", p.getStatus().name());
        out.put("orderNo", p.getOrderNo());
        out.put("product", p.getProduct());
        out.put("amount", p.getAmount());
        return out;
    }

    /** 전액 환불(취소 API). 실패하면 예외 — 아무것도 바꾸지 않는다. */
    public CoinPayment refund(Long id) {
        CoinPayment p = repo.findById(id).orElseThrow(() -> new IllegalArgumentException("결제 내역을 찾을 수 없습니다."));
        if (p.getStatus() != CoinPayStatus.PAID) {
            throw new IllegalArgumentException(p.getStatus() == CoinPayStatus.REFUNDED ? "이미 환불한 주문입니다." : "결제가 끝난 주문만 환불할 수 있습니다.");
        }
        kiwoom.cancel(Method.cancelNameOf(p.getPayMethod()), p.getDaoutrx(), p.getAmount(), "고객 환불");
        p.setStatus(CoinPayStatus.REFUNDED);
        p.setRefundedAt(LocalDateTime.now());
        log.info("코인 결제 환불 order={} won={}", p.getOrderNo(), p.getAmount());
        return repo.save(p);
    }

    private static int parseInt(String s) {
        try {
            return s == null ? -1 : Integer.parseInt(s.trim());
        } catch (NumberFormatException e) {
            return -1;
        }
    }
}
