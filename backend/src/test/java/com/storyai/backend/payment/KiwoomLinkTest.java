package com.storyai.backend.payment;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.payment.KiwoomLink.Method;
import org.junit.jupiter.api.Test;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 키움페이 페이지 링크: 결제수단별 주소·항목, 통지 IP 검사, 테스트→운영 전환. */
class KiwoomLinkTest {

    private static final KiwoomLink.Order ORDER = new KiwoomLink.Order(
            "TH12-abc", 9900, "1", "우리|아이 동화책 (PDF)", "PDF24", "parent@example.com", "홍길동", "parent@example.com",
            "https://todayhero.co.kr/pay/return?job=12", "https://todayhero.co.kr/pay/fail?job=12", "https://todayhero.co.kr/pay/cancel?job=12");

    private KiwoomPayClient client(String linkBase, String methods, String card, String ips) {
        return new KiwoomPayClient("kiwoom", "CTEST", "", card, methods, "", linkBase,
                "https://apitest.kiwoompay.co.kr", ips, new ObjectMapper());
    }

    @Test
    void everyMethodSendsTheRequiredFieldsAndNoPipe() {
        for (Method m : Method.values()) {
            Map<String, String> f = KiwoomLink.fields(m, "CTEST", ORDER);
            assertThat(f).containsEntry("CPID", "CTEST").containsEntry("ORDERNO", "TH12-abc")
                    .containsEntry("PRODUCTTYPE", "1").containsEntry("BILLTYPE", "1").containsEntry("AMOUNT", "9900")
                    .containsKey("PRODUCTNAME").containsKey("HOMEURL");
            assertThat(f.get("PRODUCTNAME")).doesNotContain("|");
            f.values().forEach(v -> assertThat(v).doesNotContain("|"));
        }
        assertThat(KiwoomLink.fields(Method.CARD, "CTEST", ORDER)).containsEntry("TAXFREECD", "00").doesNotContainKey("quotaopt");
        assertThat(KiwoomLink.fields(Method.CARDK, "CTEST", ORDER)).containsEntry("TAXFREECD", "00").containsEntry("quotaopt", "12");
        assertThat(KiwoomLink.fields(Method.KAKAOPAY, "CTEST", ORDER)).containsEntry("FREE_AMT", "0")
                .containsKey("FAILURL").containsKey("CLOSEURL").doesNotContainKey("DIRECTRESULTFLAG");
        assertThat(KiwoomLink.fields(Method.MOBILE, "CTEST", ORDER)).containsEntry("DIRECTRESULTFLAG", "Y").containsKey("FAILURL");
        assertThat(KiwoomLink.fields(Method.VACCOUNT, "CTEST", ORDER)).containsEntry("VTAXFREECD", "00").containsEntry("CASHRECEIPTFLAG", "1");
        assertThat(KiwoomLink.fields(Method.BANK, "CTEST", ORDER)).doesNotContainKey("TAXFREECD").containsEntry("DIRECTRESULTFLAG", "Y");
        for (Method m : new Method[] {Method.NAVERPAY, Method.SAMSUNGPAY, Method.APPLEPAY}) { // 통합 LINK 매뉴얼 2.5·2.6
            assertThat(m.isUnified()).isTrue();
            assertThat(KiwoomLink.fields(m, "CTEST", ORDER)).containsEntry("TAXFREECD", "00").containsEntry("FREE_AMT", "0")
                    .containsEntry("DIRECTRESULTFLAG", "Y").containsKey("FAILURL").containsKey("CLOSEURL");
        }
        assertThat(Method.SAMSUNGPAY.cancelName()).isEqualTo("CARD");
        assertThat(Method.APPLEPAY.cancelName()).isEqualTo("CARD");
        assertThat(Method.NAVERPAY.cancelName()).isEqualTo("NAVERPAY");
        assertThat(Method.cancelNameOf("CARDK")).isEqualTo("CARDK");
        assertThat(Method.cancelNameOf("UNKNOWN")).isEqualTo("UNKNOWN");
    }

    @Test
    void unifiedMethodsOpenTheLinkEncWindowAndNeedTheHash() {
        KiwoomPayClient c = client("https://ssltest.kiwoompay.co.kr", "CARD,NAVERPAY,SAMSUNGPAY,APPLEPAY", "CARD", "");
        assertThat(c.payUrl(Method.NAVERPAY, false)).isEqualTo("https://apitest.kiwoompay.co.kr/pay/linkEnc");
        assertThat(c.payUrl(Method.APPLEPAY, true)).isEqualTo("https://apitest.kiwoompay.co.kr/pay/linkEnc");
        assertThat(c.methods()).containsExactly(Method.CARD, Method.NAVERPAY, Method.SAMSUNGPAY, Method.APPLEPAY);
        // 개별 결제창 수단은 해시 없이 그대로
        assertThat(c.linkFields(Method.CARD, false, ORDER)).doesNotContainKey("KIWOOM_ENC").doesNotContainKey("PAYMETHOD");
    }

    @Test
    void payUrlFollowsTheManual() {
        KiwoomPayClient test = client("https://ssltest.kiwoompay.co.kr", "CARD,KAKAOPAY", "CARDK", "");
        assertThat(test.isLive()).isFalse();
        assertThat(test.payUrl(Method.CARDK, false)).isEqualTo("https://ssltest.kiwoompay.co.kr/creditCard/DaouCreditCardMng.jsp");
        assertThat(test.payUrl(Method.CARDK, true)).isEqualTo("https://ssltest2.kiwoompay.co.kr/m/creditCard/DaouCreditCardMng.jsp");
        assertThat(test.payUrl(Method.KAKAOPAY, true)).isEqualTo("https://ssltest.kiwoompay.co.kr/m/kakao_pay/DaouKakaoPayMng.jsp");

        KiwoomPayClient live = client("https://ssl.kiwoompay.co.kr", "CARD", "CARD", "");
        assertThat(live.isLive()).isTrue();
        assertThat(live.payUrl(Method.CARD, false)).isEqualTo("https://ssl.kiwoompay.co.kr/card/DaouCardMng.jsp");
        assertThat(live.payUrl(Method.CARDK, true)).isEqualTo("https://ssl2.kiwoompay.co.kr/m/creditCard/DaouCreditCardMng.jsp");
        assertThat(live.payUrl(Method.BANK, true)).isEqualTo("https://ssl.kiwoompay.co.kr/m/bank2/DaouBankMng.jsp");
    }

    @Test
    void resolvePicksTheContractedCardAndRejectsDisabledMethods() {
        KiwoomPayClient c = client("https://ssltest.kiwoompay.co.kr", "CARD,KAKAOPAY,VACCOUNT", "CARDK", "");
        assertThat(c.resolve(null)).isEqualTo(Method.CARDK);
        assertThat(c.resolve("CARD")).isEqualTo(Method.CARDK);
        assertThat(c.resolve("kakaopay")).isEqualTo(Method.KAKAOPAY);
        assertThat(c.methods()).containsExactly(Method.CARDK, Method.KAKAOPAY, Method.VACCOUNT);
        assertThatThrownBy(() -> c.resolve("BANK")).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> c.resolve("PAYPAL")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void notifyIpRangeFromTheManual() {
        KiwoomPayClient c = client("https://ssltest.kiwoompay.co.kr", "CARD", "CARD", "27.102.213.200-27.102.213.209");
        assertThat(c.notifyIpAllowed("27.102.213.200")).isTrue();
        assertThat(c.notifyIpAllowed("27.102.213.209")).isTrue();
        assertThat(c.notifyIpAllowed("27.102.213.210")).isFalse();
        assertThat(c.notifyIpAllowed("1.2.3.4")).isFalse();
        assertThat(c.notifyIpAllowed(null)).isFalse();
        KiwoomPayClient shortRange = client("https://ssltest.kiwoompay.co.kr", "CARD", "CARD", "27.102.213.200-209, 10.0.0.1");
        assertThat(shortRange.notifyIpAllowed("27.102.213.205")).isTrue();
        assertThat(shortRange.notifyIpAllowed("10.0.0.1")).isTrue();
        assertThat(shortRange.notifyIpAllowed("10.0.0.2")).isFalse();
        assertThat(client("https://ssltest.kiwoompay.co.kr", "CARD", "CARD", "").notifyIpAllowed("1.2.3.4")).isTrue(); // 비우면 검사 안 함
    }
}
