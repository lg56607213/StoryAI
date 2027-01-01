package com.storyai.backend.payment;

/**
 * 취소 요청을 보냈지만 결과를 알 수 없다(답이 늦거나 끊겼거나 읽을 수 없다). 실제로는 취소됐을 수 있으므로
 * "취소 안 됨"으로 다루면 안 된다. 상점관리자에서 승인 거래번호로 확인한다.
 */
public class KiwoomCancelUnknownException extends IllegalStateException {

    public KiwoomCancelUnknownException(String message, Throwable cause) {
        super(message, cause);
    }
}
