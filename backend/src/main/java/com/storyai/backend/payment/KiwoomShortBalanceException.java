package com.storyai.backend.payment;

/**
 * 키움페이 9029 "상점의 취소가능 금액이 부족합니다". 취소는 확실히 안 됐고, 결제일이 지난 취소는 취소하는 날의 매출에서
 * 빠지므로 매출이 생긴 뒤 같은 요청을 다시 보내면 될 수 있다. 환불을 접수해 두고 나중에 다시 취소한다.
 */
public class KiwoomShortBalanceException extends IllegalStateException {

    public static final String CODE = "9029";

    public KiwoomShortBalanceException(String message) {
        super(message);
    }
}
