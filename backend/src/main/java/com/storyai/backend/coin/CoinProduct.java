package com.storyai.backend.coin;

import java.util.Arrays;
import java.util.Optional;

/**
 * 코인레이더에서 파는 것. 금액은 부가세 포함 결제 금액이며 코인 서버의 설정(configs/default.yaml billing)과 같아야 한다.
 * 주문번호 앞 글자: CW = 이용권, CC = AI 충전.
 */
public enum CoinProduct {
    PASS7("pass7", "CW", 9900, "7일 이용권"),
    CREDIT5000("credit5000", "CC", 5000, "AI 충전 5,000원"),
    CREDIT10000("credit10000", "CC", 10000, "AI 충전 10,000원"),
    CREDIT30000("credit30000", "CC", 30000, "AI 충전 30,000원");

    private final String code;
    private final String orderPrefix;
    private final int won;
    private final String label;

    CoinProduct(String code, String orderPrefix, int won, String label) {
        this.code = code;
        this.orderPrefix = orderPrefix;
        this.won = won;
        this.label = label;
    }

    public String code() {
        return code;
    }

    public String orderPrefix() {
        return orderPrefix;
    }

    public int won() {
        return won;
    }

    public String label() {
        return label;
    }

    public static Optional<CoinProduct> of(String code) {
        return Arrays.stream(values()).filter(p -> p.code.equals(code)).findFirst();
    }

    public static String labelOf(String code) {
        return of(code).map(CoinProduct::label).orElse(code);
    }
}
