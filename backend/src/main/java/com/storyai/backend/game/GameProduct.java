package com.storyai.backend.game;

import java.util.Arrays;
import java.util.Optional;

/**
 * 게임에서 파는 것과 값. 게임 서버(game-api/worker.js 의 PRODUCTS)·게임 화면(game.js)의 값과 같아야 한다.
 * 금액은 이 표로 다시 확인한다(게임 서버가 보낸 값을 그대로 믿지 않는다).
 */
public enum GameProduct {
    STARS100("stars100", "별 100개", 3000, true),
    STARS300("stars300", "별 300개", 9000, true),
    STARS500("stars500", "별 500개", 15000, true),
    STARS1000("stars1000", "별 1,000개", 30000, true),
    PASS1M("pass1m", "이야기 이용권 1개월", 4900, false);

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
