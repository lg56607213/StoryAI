package com.storyai.backend.payment;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

/**
 * 키움페이 "페이지 링크(LINK)" 결제창 규격 — 가맹점 제공 매뉴얼(신용카드D/K·카카오페이·계좌이체·휴대폰·가상계좌 V1.0) 그대로.
 * <p>
 * 흐름: 브라우저가 결제창 주소(JSP)로 폼을 POST → 고객이 결제 → 키움페이가 상점관리자에 등록된 DB처리URL
 * (/api/pay/kiwoom/notify)을 GET 으로 불러 결과를 알린다 → 우리가 {@code <RESULT>SUCCESS</RESULT>} 를 답하면 끝.
 * 결제창 자체에는 서명이 없으므로, 통지는 반드시 키움페이 서버 IP 와 금액·주문번호로 검증한다.
 * <p>
 * 이 클래스는 설정을 모르는 순수 변환기다(결제수단별 주소 경로·보낼 항목). 설정값(CPID·테스트/운영)은 {@link KiwoomPayClient}.
 */
public final class KiwoomLink {

    private KiwoomLink() {
    }

    /** 결제수단. 통지의 PAYMETHOD 값, 결제창 경로(PC/모바일), 팝업 크기는 매뉴얼의 sample.html 값. */
    public enum Method {
        /** 신용카드D(DaouCardMng). */
        CARD("CARD", "신용카드", "/card/DaouCardMng.jsp", "/m/card/DaouCardMng.jsp", 579, 527),
        /** 신용카드K(DaouCreditCardMng) — 모바일은 ssl2 호스트. */
        CARDK("CARD", "신용카드", "/creditCard/DaouCreditCardMng.jsp", "/m/creditCard/DaouCreditCardMng.jsp", 469, 507),
        KAKAOPAY("KAKAOPAY", "카카오페이", "/kakao_pay/DaouKakaoPayMng.jsp", "/m/kakao_pay/DaouKakaoPayMng.jsp", 468, 538),
        BANK("BANK", "실시간 계좌이체", "/bank/DaouBankMng.jsp", "/m/bank2/DaouBankMng.jsp", 480, 480),
        MOBILE("MOBILE", "휴대폰 결제", "/2.0/mobile/DaouMobileMng.jsp", "/m/mobile/DaouMobileMng.jsp", 480, 560),
        /** 가상계좌: 계좌가 발급되고(VACCOUNTISSUE), 입금되면(VACCOUNT) 그때 승인 통지가 온다. */
        VACCOUNT("VACCOUNT", "가상계좌(무통장입금)", "/vaccount/DaouVaccountMng.jsp", "/m/vaccount/DaouVaccountMng.jsp", 480, 560);

        private final String notifyName;
        private final String label;
        private final String pcPath;
        private final String mobilePath;
        private final int popupW;
        private final int popupH;

        Method(String notifyName, String label, String pcPath, String mobilePath, int popupW, int popupH) {
            this.notifyName = notifyName;
            this.label = label;
            this.pcPath = pcPath;
            this.mobilePath = mobilePath;
            this.popupW = popupW;
            this.popupH = popupH;
        }

        /** 통지(DB처리URL)의 PAYMETHOD 값. 신용카드는 D/K 모두 CARD. */
        public String notifyName() {
            return notifyName;
        }

        public String label() {
            return label;
        }

        public String path(boolean mobile) {
            return mobile ? mobilePath : pcPath;
        }

        public int popupW() {
            return popupW;
        }

        public int popupH() {
            return popupH;
        }

        /** 신용카드(D/K) 계열인지 — 화면에는 "CARD" 하나로 보이고, 계약된 쪽(KIWOOM_CARD_METHOD)으로 바뀐다. */
        public boolean isCard() {
            return this == CARD || this == CARDK;
        }

        public static Optional<Method> of(String code) {
            if (code == null) {
                return Optional.empty();
            }
            String c = code.trim().toUpperCase();
            return Arrays.stream(values()).filter(m -> m.name().equals(c)).findFirst();
        }
    }

    /** 결제창에 보낼 주문 내용. 모든 값은 서버가 정한 것이어야 한다(금액은 특히). */
    public record Order(String orderNo, int amount, String productType, String productName, String productCode,
                        String userId, String userName, String email,
                        String homeUrl, String failUrl, String closeUrl) {
    }

    /**
     * 결제수단별 요청 항목. 필수 항목(CPID·ORDERNO·PRODUCTTYPE·BILLTYPE·AMOUNT·PRODUCTNAME)은 모든 수단이 같고,
     * 수단마다 과세구분·할부·현금영수증·돌아올 주소 항목이 다르다. 값에 파이프(|)가 있으면 9011 오류라 모두 지운다.
     */
    public static Map<String, String> fields(Method m, String cpid, Order o) {
        Map<String, String> f = new LinkedHashMap<>();
        f.put("CPID", clean(cpid, 20));
        f.put("ORDERNO", clean(o.orderNo(), 50));
        f.put("PRODUCTTYPE", clean(o.productType(), 2));
        f.put("BILLTYPE", "1");
        f.put("AMOUNT", String.valueOf(o.amount()));
        f.put("PRODUCTNAME", clean(o.productName(), 50));
        f.put("PRODUCTCODE", clean(o.productCode(), 10));
        // 고객 ID 최대 길이는 카드·가상계좌 30, 나머지 50 — 짧은 쪽에 맞춘다.
        f.put("USERID", clean(o.userId(), 30));
        f.put("USERNAME", clean(o.userName(), 50));
        if (m != Method.KAKAOPAY) {
            f.put("EMAIL", clean(o.email(), 100)); // 결제창 이메일 칸에 미리 채워진다(카카오페이는 항목 없음)
        }
        switch (m) {
            case CARD -> f.put("TAXFREECD", "00");            // 과세(가격은 VAT 포함)
            case CARDK -> {
                f.put("TAXFREECD", "00");
                f.put("quotaopt", "12");                      // 최대 할부 개월(매뉴얼: 12, 변수명 소문자)
            }
            case KAKAOPAY -> {
                f.put("FREE_AMT", "0");                       // 결제금액 중 비과세 금액
                f.put("CASHRECEIPTFLAG", "Y");                // 카카오머니 결제 시 현금영수증 발행
            }
            case VACCOUNT -> {
                f.put("CASHRECEIPTFLAG", "1");                // 1:발행
                f.put("VTAXFREECD", "00");
            }
            default -> {
                // BANK·MOBILE: 추가 항목 없음
            }
        }
        // 결제가 끝난 뒤 돌아올 주소. DIRECTRESULTFLAG=Y 면 키움페이 완료 창 없이 HOMEURL 로 바로 온다(카카오페이는 항목 없음).
        f.put("HOMEURL", o.homeUrl());
        if (m != Method.KAKAOPAY) {
            f.put("DIRECTRESULTFLAG", "Y");
        }
        if (m == Method.KAKAOPAY || m == Method.MOBILE) {
            f.put("FAILURL", o.failUrl());
            f.put("CLOSEURL", o.closeUrl());
        }
        return f;
    }

    /** 파이프 제거 + 길이 제한(바이트가 아닌 글자 기준이라 한글은 더 짧게 잘린다 — 50자 상품명은 25자). */
    static String clean(String s, int max) {
        if (s == null) {
            return "";
        }
        String t = s.replace("|", " ").trim();
        int limit = isAscii(t) ? max : Math.max(1, max / 2);
        return t.length() > limit ? t.substring(0, limit) : t;
    }

    private static boolean isAscii(String s) {
        for (int i = 0; i < s.length(); i++) {
            if (s.charAt(i) > 127) {
                return false;
            }
        }
        return true;
    }
}
