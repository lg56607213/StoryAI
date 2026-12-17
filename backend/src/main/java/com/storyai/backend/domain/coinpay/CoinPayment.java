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

    @Column(length = 300)
    private String failReason;

    @CreationTimestamp
    private LocalDateTime createdAt;
}
