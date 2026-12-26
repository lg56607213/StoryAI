package com.storyai.backend.game;

import java.util.Arrays;
import java.util.Optional;

/**
 * 게임에서 파는 것과 값. 게임 서버(game-api/worker.js 의 PRODUCTS)·게임 화면(game.js)의 값과 같아야 한다.
 * 금액은 이 표로 다시 확인한다(게임 서버가 보낸 값을 그대로 믿지 않는다).
 * won 은 실제로 결제하는 금액(부가세 포함): 별은 화면 표시가 1,000원이면 1,100원을 받는다(2026-12-08 사용자 결정).
 * 이용권은 화면에도 부가세 포함 값을 그대로 보여 준다(2026-12-26 사용자 결정: 월 9,900원, 1년 59,000원).
 */
public enum GameProduct {
    STARS100("stars100", "별 100개", 1100, true),
    STARS200("stars200", "별 200개", 1980, true),
    STARS300("stars300", "별 300개", 2750, true),
    PASS1M("pass1m", "이야기 이용권 1개월", 9900, false),
    PASS1Y("pass1y", "이야기 이용권 1년", 59000, false);

    private final String code;
    private final String label;
    private final int won;
    private final boolean stars;

    GameProduct(String code, String label, int won, boolean stars) {
        this.code = code;
        this.label = label;
        this.won = won;
        this.stars = stars;
    }

    public String code() {
        return code;
    }

    public String label() {
        return label;
    }

    public int won() {
        return won;
    }

    /** 주문번호 앞 두 글자: 별 충전은 GS, 이용권은 GP. */
    public String orderPrefix() {
        return stars ? "GS" : "GP";
    }

    public static Optional<GameProduct> of(String code) {
        return Arrays.stream(values()).filter(p -> p.code.equals(code)).findFirst();
    }

    public static String labelOf(String code) {
        return of(code).map(GameProduct::label).orElse(code);
    }
}
