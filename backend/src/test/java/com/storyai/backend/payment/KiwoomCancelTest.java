package com.storyai.backend.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.Charset;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 취소 API: 확실한 실패와 "결과를 모름"을 가른다. 키움페이는 이 컴퓨터의 가짜 서버로 흉내 낸다. */
class KiwoomCancelTest {

    private HttpServer pg;
    private String base;
    private String returnUrl;
    private String answer;
    private int answerStatus = 200;
    private boolean drop;
    private Charset charset = Charset.forName("EUC-KR");

    @BeforeEach
    void setUp() throws Exception {
        pg = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
        base = "http://127.0.0.1:" + pg.getAddress().getPort();
        returnUrl = base + "/cancel";
        pg.createContext("/pay/ready", x -> {
            byte[] b = ("{\"RETURNURL\":\"" + returnUrl + "\",\"TOKEN\":\"T\"}").getBytes();
            x.sendResponseHeaders(200, b.length);
            x.getResponseBody().write(b);
            x.close();
        });
        pg.createContext("/cancel", x -> {
            x.getRequestBody().readAllBytes();
            if (!drop) {
                byte[] b = answer.getBytes(charset);
                x.sendResponseHeaders(answerStatus, b.length);
                x.getResponseBody().write(b);
            }
            x.close(); // drop: 요청은 받았는데 답 없이 끊는다
        });
        pg.start();
    }

    @AfterEach
    void tearDown() {
        pg.stop(0);
    }

    private void cancel() {
        new KiwoomPayClient("kiwoom", "CTEST", "KEY", "CARD", "CARD", "", base, base, "", new ObjectMapper())
                .cancel("CARD", "TRX1", 1100, "고객 환불");
    }

    @Test
    void successCode() {
        answer = "{\"RESULTCODE\":\"0000\"}";
        assertThatCode(this::cancel).doesNotThrowAnyException();
    }

    @Test
    void shortBalanceIsItsOwnFailureAndUtf8ReasonIsReadable() {
        charset = java.nio.charset.StandardCharsets.UTF_8;
        answer = "{\"RESULTCODE\":\"9029\",\"ERRORMESSAGE\":\"상점의 취소가능 금액이 부족합니다\"}";
        assertThatThrownBy(this::cancel).isInstanceOf(KiwoomShortBalanceException.class).hasMessageContaining("취소가능 금액이 부족");
    }

    @Test
    void refusalIsASureFailureWithTheReason() {
        answer = "{\"RESULTCODE\":\"9999\",\"ERRORMESSAGE\":\"취소 불가\"}";
        assertThatThrownBy(this::cancel).isExactlyInstanceOf(IllegalStateException.class).hasMessageContaining("[9999] 취소 불가");
    }

    @Test
    void refusalKeepsTheWholeAnswerWithoutSecrets() {
        returnUrl = base + "/cancel?k=SECRETQ";
        answer = "{\"RESULTCODE\":\"FAIL,FAIL\",\"TOKEN\":\"SECRETT\",\"DETAIL\":{\"CARDNO\":\"SECRETC\",\"REASON\":\"why\"}}";
        assertThatThrownBy(this::cancel).isExactlyInstanceOf(IllegalStateException.class)
                .hasMessageContaining("[FAIL,FAIL]").hasMessageContaining("why").hasMessageContaining("/cancel,")
                .hasMessageContaining("수단 CARD").hasMessageNotContaining("SECRET").hasMessageNotContaining("KEY");
    }

    @Test
    void droppedAnswerIsUnknown() {
        drop = true;
        assertThatThrownBy(this::cancel).isInstanceOf(KiwoomCancelUnknownException.class).hasMessageContaining("TRX1");
    }

    @Test
    void serverErrorOrUnreadableAnswerIsUnknown() {
        answer = "oops";
        answerStatus = 500;
        assertThatThrownBy(this::cancel).isInstanceOf(KiwoomCancelUnknownException.class);
        answerStatus = 200;
        assertThatThrownBy(this::cancel).isInstanceOf(KiwoomCancelUnknownException.class);
        answer = "{}";
        assertThatThrownBy(this::cancel).isInstanceOf(KiwoomCancelUnknownException.class);
    }

    @Test
    void notConnectedIsASureFailure() {
        returnUrl = "http://127.0.0.1:1/cancel"; // 닫힌 포트
        assertThatThrownBy(this::cancel).isExactlyInstanceOf(IllegalStateException.class);
    }
}
