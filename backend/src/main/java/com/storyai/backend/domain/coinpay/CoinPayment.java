package com.storyai.backend.domain.coinpay;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * 코인레이더(coininvest.co.kr)의 결제 1건 — 7일 이용권 또는 AI 충전.
 * 주문은 코인 서버가 만들고(주문번호 CW…/CC…), 결제창·승인 확인·취소만 여기서 한다.
 * 승인을 확인하면 PAID 로 바꾸고 코인 서버에 알린다. 코인 서버는 이 서버의 상태 조회로 다시 확인한 뒤 지급한다.
 */
@Entity
@Table(name = "coin_payment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CoinPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 코인 서버가 만든 주문번호(키움페이 ORDERNO). */
    @Column(nullable = false, unique = true, length = 50)
    private String orderNo;

    /** 코인 회원 아이디. */
    @Column(nullable = false, length = 40)
    private String login;

    /** 상품 코드(pass7, credit5000 …). */
    @Column(nullable = false, length = 20)
    private String product;

    /** 결제 금액(원, VAT 포함). 통지 금액과 일치해야 승인 처리한다. */
    @Column(nullable = false)
    private int amount;

    @Column(length = 20)
    private String payMethod;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private CoinPayStatus status = CoinPayStatus.READY;

    @Column(length = 30)
    private String daoutrx;

    private String authNo;

    private String cardName;

    private LocalDateTime paidAt;

    /** 코인 서버에 승인을 알린 때(실패하면 비어 있고, 코인 서버가 스스로 조회해 지급한다). */
    private LocalDateTime notifiedAt;

    private LocalDateTime refundedAt;

    /** 환불을 접수한 때. 취소가능 금액이 모자라 바로 취소하지 못했고, 서버가 나중에 다시 취소한다(RefundRetryJob). */
    private LocalDateTime refundRequestedAt;
    /** 마지막으로 다시 취소해 본 때와 그 결과 사유. */
    private LocalDateTime refundTriedAt;
    @Column(length = 300)
    private String refundNote;
    /** 취소 결과를 알 수 없어 자동으로 다시 취소하지 않는다(사람이 상점관리자에서 확인). */
    private Boolean refundHold;
    /** 담당자에게 마지막으로 메일을 보낸 때. */
    private LocalDateTime refundMailedAt;

    @Column(length = 300)
    private String failReason;

    @CreationTimestamp
    private LocalDateTime createdAt;

    /** 환불을 접수했고 아직 취소되지 않았는지. */
    public boolean refundPending() {
        return refundRequestedAt != null && status == CoinPayStatus.PAID;
    }

    public boolean refundHeld() {
        return Boolean.TRUE.equals(refundHold);
    }
}
