package com.storyai.backend.payment;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.storyai.backend.payment.KiwoomLink.Method;
import jakarta.annotation.PostConstruct;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.Charset;
import java.time.Duration;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * 키움페이 설정 + 결제창 주소 + 취소 API 클라이언트.
 * <ul>
 *   <li>결제: 페이지 링크(LINK). 결제창 주소는 {@link #payUrl}, 보낼 항목은 {@link #linkFields}.
 *       테스트 서버 ssltest.kiwoompay.co.kr / 운영 서버 ssl.kiwoompay.co.kr (KIWOOM_LINK_BASE).
 *       네이버페이·삼성페이·애플페이는 통합결제 LINK(KIWOOM_API_BASE/pay/linkEnc, 1단계 /pay/hash)로 연다.</li>
 *   <li>통지: 상점관리자 → 고객지원 → 연동정보설정에 DB처리URL 로 {@code https://api.todayhero.co.kr/api/pay/kiwoom/notify} 등록.
 *       통지는 키움페이 운영서버 IP(27.102.213.200~209)에서만 받는다(KIWOOM_NOTIFY_IPS).</li>
 *   <li>취소: 통합취소 API(/pay/ready → RETURNURL). 결제연동키(KIWOOM_CANCEL_AUTH_KEY)가 있을 때만 쓰고,
 *       없으면 상점관리자에서 취소한다.</li>
 * </ul>
 * CPID 가 없으면 isConfigured()=false(결제창을 열지 않는다).
 */
@Slf4j
@Component
public class KiwoomPayClient {

    private final String provider;
    private final String cpid;
    private final String cancelAuthKey;
    private final Method cardMethod;
    private final Set<Method> enabled;
    private final String productTypeOverride;
    private final String linkBase;
    private final String apiBase;
    private final String notifyIps;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(20))
            .build();

    public KiwoomPayClient(
            @Value("${storyai.payment.provider:none}") String provider,
            @Value("${storyai.payment.kiwoom.cpid:}") String cpid,
            @Value("${storyai.payment.kiwoom.cancel-auth-key:}") String cancelAuthKey,
            @Value("${storyai.payment.kiwoom.card-method:CARD}") String cardMethod,
            @Value("${storyai.payment.kiwoom.methods:CARD,KAKAOPAY,BANK,MOBILE,VACCOUNT}") String methods,
            @Value("${storyai.payment.kiwoom.product-type:}") String productTypeOverride,
            @Value("${storyai.payment.kiwoom.link-base:https://ssltest.kiwoompay.co.kr}") String linkBase,
            @Value("${storyai.payment.kiwoom.api-base:https://apitest.kiwoompay.co.kr}") String apiBase,
            @Value("${storyai.payment.kiwoom.notify-ips:27.102.213.200-27.102.213.209}") String notifyIps,
            ObjectMapper mapper) {
        this.provider = provider;
        this.cpid = cpid == null ? "" : cpid.trim();
        this.cancelAuthKey = cancelAuthKey == null ? "" : cancelAuthKey.trim();
        this.cardMethod = "CARDK".equalsIgnoreCase(cardMethod == null ? "" : cardMethod.trim()) ? Method.CARDK : Method.CARD;
        this.enabled = parseMethods(methods, this.cardMethod);
        this.productTypeOverride = productTypeOverride;
        this.linkBase = linkBase.replaceAll("/+$", "");
        this.apiBase = apiBase.replaceAll("/+$", "");
        this.notifyIps = notifyIps == null ? "" : notifyIps.trim();
        this.mapper = mapper;
    }

    /** "CARD,KAKAOPAY,…" → 쓸 수 있는 수단. CARD/CARDK 는 계약된 카드 쪽 하나로 모은다. */
    private static Set<Method> parseMethods(String csv, Method card) {
        Set<Method> out = new LinkedHashSet<>();
        for (String s : (csv == null ? "" : csv).split(",")) {
            Method.of(s).ifPresent(m -> out.add(m.isCard() ? card : m));
        }
        if (out.isEmpty()) {
            out.add(card);
        }
        return out;
    }

    @PostConstruct
    void logConfig() {
        log.info("KiwoomPayClient 설정: provider={}, configured={}, live={}, card={}, methods={}, linkBase={}, apiBase={}, canCancel={}, notifyIps={}",
                provider, isConfigured(), isLive(), cardMethod, enabled, linkBase, apiBase, canCancel(), notifyIps.isBlank() ? "(검사 안 함)" : notifyIps);
        if (isConfigured() && isLive() == apiBase.contains("apitest")) {
            log.warn("키움페이 결제창({})과 취소 API({})의 운영/테스트가 서로 다릅니다. 이대로면 결제한 것을 취소할 수 없습니다. KIWOOM_API_BASE 를 확인하세요.",
                    linkBase, apiBase);
        }
    }

    /** 결제 UI(결제 흐름)를 노출할지. provider=kiwoom이면 true (CPID 없어도 심사용 결제화면 표시 가능). */
    public boolean uiEnabled() {
        return "kiwoom".equalsIgnoreCase(provider);
    }

    /** 실제 결제 요청이 가능한지(CPID까지 있음). */
    public boolean isConfigured() {
        return uiEnabled() && !cpid.isBlank();
    }

    /** 운영 결제창(ssl.kiwoompay.co.kr)인지. 테스트 서버(ssltest)면 false. */
    public boolean isLive() {
        return !linkBase.contains("ssltest");
    }

    public String cpid() {
        return cpid;
    }

    /** 계약된 신용카드 상품(CARD=신용카드D, CARDK=신용카드K). */
    public Method cardMethod() {
        return cardMethod;
    }

    /** 화면에 보여 줄 결제수단(설정 순서). */
    public List<Method> methods() {
        return new ArrayList<>(enabled);
    }

    /**
     * 화면이 고른 결제수단 코드를 실제 수단으로. 비어 있으면 카드, CARD/CARDK 는 계약된 카드 쪽으로.
     * 설정에서 꺼 둔 수단이면 거절한다.
     */
    public Method resolve(String code) {
        Method m = code == null || code.isBlank() ? cardMethod
                : Method.of(code).orElseThrow(() -> new IllegalArgumentException("지원하지 않는 결제수단입니다: " + code));
        if (m.isCard()) {
            m = cardMethod;
        }
        if (!enabled.contains(m)) {
            throw new IllegalArgumentException(m.label() + " 결제는 지금 쓸 수 없습니다.");
        }
        return m;
    }

    /**
     * 상품구분(1:디지털, 2:실물). 상점에 등록된 구분과 일치해야 함(불일치 시 9102 오류).
     * KIWOOM_PRODUCT_TYPE 환경변수가 지정되면 그 값으로 고정(심사/단일구분 테스트 상점용),
     * 없으면 주문 유형(실물=2/디지털=1)에 따라 자동.
     */
    public String productType(boolean physical) {
        if (productTypeOverride != null && !productTypeOverride.isBlank()) {
            return productTypeOverride.trim();
        }
        return physical ? "2" : "1";
    }

    /**
     * 결제창 주소. 운영 주소는 테스트 주소에서 "test" 를 뺀 것(매뉴얼). 신용카드K 모바일만 ssltest2/ssl2 호스트.
     */
    public String payUrl(Method m, boolean mobile) {
        if (m.isUnified()) {
            return apiBase + m.path(mobile); // 통합결제 LINK: api(.test).kiwoompay.co.kr/pay/linkEnc
        }
        String base = linkBase;
        if (m == Method.CARDK && mobile) {
            base = base.replace("://ssltest.", "://ssltest2.").replace("://ssl.", "://ssl2.");
        }
        return base + m.path(mobile);
    }

    /**
     * 결제창에 보낼 항목. 개별 결제창(JSP) 수단은 {@link KiwoomLink#fields} 그대로이고,
     * 통합결제 LINK 수단(네이버페이·삼성페이·애플페이)은 PAYMETHOD·TYPE 을 더하고
     * 1단계 /pay/hash 에서 받은 KIWOOM_ENC(보안 해시, 매뉴얼 V3.1)를 붙인다 — 해시가 없으면 결제창을 열지 않는다.
     */
    public java.util.Map<String, String> linkFields(Method m, boolean mobile, KiwoomLink.Order o) {
        java.util.Map<String, String> f = KiwoomLink.fields(m, cpid, o);
        if (!m.isUnified()) {
            return f;
        }
        String type = mobile ? "M" : "P";
        f.put("PAYMETHOD", m.name());
        f.put("TYPE", type);
        f.put("KIWOOM_ENC", linkHash(m, type, o.orderNo(), o.amount()));
        return f;
    }

    /** 통합결제 LINK 1단계: POST /pay/hash {PAYMETHOD, TYPE, CPID, ORDERNO, AMOUNT} → KIWOOM_ENC. */
    String linkHash(Method m, String type, String orderNo, int amount) {
        requireConfigured();
        ObjectNode body = mapper.createObjectNode();
        body.put("PAYMETHOD", m.name());
        body.put("TYPE", type);
        body.put("CPID", cpid);
        body.put("ORDERNO", orderNo);
        body.put("AMOUNT", String.valueOf(amount));
        JsonNode res = postJson(apiBase + "/pay/hash", body, java.nio.charset.StandardCharsets.UTF_8, cancelAuthKey);
        String code = res.path("RESULTCODE").asText("");
        String enc = res.path("KIWOOM_ENC").asText("");
        if (!"0000".equals(code) || enc.isBlank()) {
            throw new IllegalStateException("키움페이 결제창 준비 실패 [" + code + "] " + res.path("ERRORMESSAGE").asText(""));
        }
        return enc;
    }

    /**
     * 통지를 보낸 IP 가 키움페이 서버인지. 설정이 비어 있으면 검사하지 않는다.
     * 항목은 쉼표로 여러 개: "27.102.213.200-27.102.213.209", "27.102.213.200-209", "1.2.3.4".
     */
    public boolean notifyIpAllowed(String ip) {
        if (notifyIps.isBlank()) {
            return true;
        }
        long v = ipv4(ip);
        if (v < 0) {
            return false;
        }
        for (String entry : notifyIps.split(",")) {
            String e = entry.trim();
            if (e.isEmpty()) {
                continue;
            }
            int dash = e.indexOf('-');
            long lo;
            long hi;
            if (dash < 0) {
                lo = hi = ipv4(e);
            } else {
                String a = e.substring(0, dash).trim();
                String b = e.substring(dash + 1).trim();
                lo = ipv4(a);
                hi = b.contains(".") ? ipv4(b) : ipv4(a.substring(0, a.lastIndexOf('.') + 1) + b);
            }
            if (lo >= 0 && hi >= 0 && v >= lo && v <= hi) {
                return true;
            }
        }
        return false;
    }

    private static long ipv4(String s) {
        if (s == null) {
            return -1;
        }
        String[] p = s.trim().split("\\.");
        if (p.length != 4) {
            return -1;
        }
        long v = 0;
        for (String q : p) {
            try {
                int n = Integer.parseInt(q);
                if (n < 0 || n > 255) {
                    return -1;
                }
                v = (v << 8) | n;
            } catch (NumberFormatException e) {
                return -1;
            }
        }
        return v;
    }

    /** 취소 API 를 쓸 수 있는지(결제연동키가 있는지). */
    public boolean canCancel() {
        return isConfigured() && !cancelAuthKey.isBlank();
    }

    /**
     * 결제 취소(부분취소 가능). 통합취소 API: 1단계 /pay/ready(RETURNURL·TOKEN) → 2단계 RETURNURL 로 취소.
     * @param payMethod 취소결제수단(CARD/CARDK/KAKAOPAY/NAVERPAY/BANK/MOBILE — 삼성페이·애플페이는 CARD, {@link Method#cancelNameOf})
     * @param trxId 승인거래번호(DAOUTRX)
     * @param amount 취소금액
     * @throws KiwoomCancelUnknownException 2단계 요청을 보냈는데 결과를 알 수 없을 때(취소됐을 수 있다).
     *         그 밖의 IllegalStateException 은 취소가 확실히 안 된 것이다.
     */
    public void cancel(String payMethod, String trxId, int amount, String reason) {
        requireConfigured();
        if (cancelAuthKey.isBlank()) {
            throw new IllegalStateException("취소 API 연동키(KIWOOM_CANCEL_AUTH_KEY)가 없습니다. 키움페이 상점관리자에서 취소해 주세요.");
        }
        if (trxId == null || trxId.isBlank()) {
            throw new IllegalStateException("승인 거래번호(DAOUTRX)가 없어 취소할 수 없습니다.");
        }
        // 1단계: ready → RETURNURL + TOKEN
        ObjectNode ready = mapper.createObjectNode();
        ready.put("CPID", cpid);
        ready.put("PAYMETHOD", payMethod);
        ready.put("CANCELREQ", "Y");
        JsonNode readyRes = postJson(apiBase + "/pay/ready", ready,
                Charset.forName("EUC-KR"), cancelAuthKey);
        String returnUrl = readyRes.path("RETURNURL").asText("");
        String token = readyRes.path("TOKEN").asText("");
        if (returnUrl.isBlank() || token.isBlank()) {
            throw new IllegalStateException("키움페이 취소 준비 실패" + detail(payMethod, apiBase, readyRes));
        }

        // 2단계: RETURNURL 로 실제 취소 요청
        ObjectNode cancel = mapper.createObjectNode();
        cancel.put("CPID", cpid);
        cancel.put("TRXID", trxId);
        cancel.put("AMOUNT", String.valueOf(amount));
        cancel.put("CANCELREASON", reason == null || reason.isBlank() ? "고객 요청" : reason);
        JsonNode res;
        try {
            res = postJson(returnUrl, cancel, Charset.forName("EUC-KR"), cancelAuthKey, token);
        } catch (IllegalStateException e) {
            if (notSent(e.getCause())) {
                throw e; // 연결조차 안 됐다 — 취소 요청이 나가지 않았다
            }
            throw new KiwoomCancelUnknownException("키움페이 취소 결과를 확인하지 못했습니다. 상점관리자에서 거래번호 "
                    + trxId + " 를 확인해 주세요. (" + e.getMessage() + ")", e);
        }
        String detail = detail(payMethod, returnUrl, res);
        String code = res.path("RESULTCODE").asText("");
        if (code.isBlank()) {
            throw new KiwoomCancelUnknownException("키움페이 취소 답에 결과 코드가 없습니다. 상점관리자에서 거래번호 "
                    + trxId + " 를 확인해 주세요." + detail, null);
        }
        if (!"0000".equals(code)) {
            String why = "키움페이 취소 실패 [" + code + "] " + res.path("ERRORMESSAGE").asText("") + detail;
            throw KiwoomShortBalanceException.CODE.equals(code)
                    ? new KiwoomShortBalanceException(why) : new IllegalStateException(why);
        }
    }

    // ---------- 내부 ----------

    /** 답에서 지울 항목: 인증값과 카드 · 고객 정보. */
    private static final java.util.regex.Pattern HIDDEN = java.util.regex.Pattern.compile(
            "TOKEN|AUTHORIZATION|KEY|ENC|CARDNO|CARDNUM|ACCOUNT|USER|NAME|MAIL|PHONE|TEL|BIRTH",
            java.util.regex.Pattern.CASE_INSENSITIVE);

    /** 취소가 안 된 까닭을 가리는 단서: 요청을 보낸 주소(물음표 뒤는 뺌), 취소 수단, 키움페이 답 전체(민감한 값은 가림). */
    private String detail(String payMethod, String url, JsonNode res) {
        JsonNode shown = res.deepCopy();
        mask(shown);
        return " (주소 " + url.replaceAll("[?#].*$", "") + ", 수단 " + payMethod + ", 답 " + snippet(shown.toString()) + ")";
    }

    private static void mask(JsonNode n) {
        if (n instanceof ObjectNode o) {
            List<String> names = new ArrayList<>();
            o.fieldNames().forEachRemaining(names::add);
            for (String f : names) {
                if (HIDDEN.matcher(f).find()) {
                    o.put(f, "***");
                }
            }
        }
        n.forEach(KiwoomPayClient::mask);
    }

    /** 서버에 연결하지 못해 요청이 나가지 않은 실패인지. */
    private static boolean notSent(Throwable cause) {
        return cause instanceof java.net.ConnectException || cause instanceof java.net.http.HttpConnectTimeoutException;
    }

    private JsonNode postJson(String url, JsonNode body, Charset charset, String authKey, String... token) {
        try {
            byte[] payload = mapper.writeValueAsString(body).getBytes(charset);
            HttpRequest.Builder req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .timeout(Duration.ofSeconds(30))
                    .header("Content-Type", "application/json;charset=" + charset.name())
                    .POST(HttpRequest.BodyPublishers.ofByteArray(payload));
            if (authKey != null && !authKey.isBlank()) {
                req.header("Authorization", authKey);
            }
            if (token != null && token.length > 0 && token[0] != null) {
                req.header("TOKEN", token[0]);
            }
            HttpResponse<byte[]> res = http.send(req.build(), HttpResponse.BodyHandlers.ofByteArray());
            String text = decode(res.body(), charset);
            if (res.statusCode() != 200) {
                throw new IllegalStateException("키움페이 HTTP " + res.statusCode() + ": " + snippet(text));
            }
            return mapper.readTree(text);
        } catch (IllegalStateException e) {
            throw e;
        } catch (Exception e) {
            throw new IllegalStateException("키움페이 호출 오류: " + e.getMessage(), e);
        }
    }

    /** 키움페이는 EUC-KR 로 물어도 UTF-8 로 답할 때가 있다. UTF-8 로 바르게 읽히면 그대로, 아니면 물어본 글자표로 읽는다. */
    private static String decode(byte[] body, Charset charset) {
        try {
            return java.nio.charset.StandardCharsets.UTF_8.newDecoder().decode(java.nio.ByteBuffer.wrap(body)).toString();
        } catch (java.nio.charset.CharacterCodingException e) {
            return new String(body, charset);
        }
    }

    private void requireConfigured() {
        if (!isConfigured()) {
            throw new IllegalStateException("결제(키움페이)가 아직 설정되지 않았습니다. (CPID 미설정)");
        }
    }

    private String snippet(String s) {
        return s == null ? "" : s.substring(0, Math.min(300, s.length()));
    }
}
