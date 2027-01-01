package com.storyai.backend.domain.gamepay;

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
 * 게임(game.todayhero.co.kr)의 결제 1건 — 별 충전 또는 이야기 이용권.
 * 주문은 게임 서버가 만들고(주문번호 GS…/GP…), 결제창·승인 확인·취소만 여기서 한다.
 * 승인을 확인하면 PAID 로 바꾸고 게임 서버에 별·이용권 지급을 요청한다. 지급이 확인되면 grantedAt 이 찬다
 * (PAID 인데 grantedAt 이 비어 있으면 "미지급" — 관리자 화면에서 다시 보낼 수 있다).
 */
@Entity
@Table(name = "game_payment")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class GamePayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** 게임 서버가 만든 주문번호(키움페이 ORDERNO). */
    @Column(nullable = false, unique = true, length = 50)
    private String orderNo;

    /** 게임 회원 아이디. */
    @Column(nullable = false, length = 40)
    private String login;

    /** 상품 코드(stars100 … pass1m). */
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
    private GamePayStatus status = GamePayStatus.READY;

    @Column(length = 30)
    private String daoutrx;
    private String authNo;
    private String cardName;

    /** 가상계좌: 발급 통지로 받은 입금 계좌(입금되면 PAID). */
    @Column(length = 50)
    private String bankName;
    @Column(length = 32)
    private String accountNo;
    @Column(length = 14)
    private String depositEndDate;

    private LocalDateTime paidAt;
    /** 게임 서버가 별·이용권을 준 것을 확인한 때. */
    private LocalDateTime grantedAt;
    /** 지급·환불 반영이 실패했을 때의 마지막 사유. */
    @Column(length = 300)
    private String syncError;

    /** 환불한 금액(원)과 그때 회수한 별. */
    @Builder.Default
    private Integer refundedAmount = 0;
    @Builder.Default
    private Integer refundedStars = 0;
    private LocalDateTime refundedAt;
    /** 환불을 게임 서버에 반영한 것을 확인한 때. */
    private LocalDateTime refundSyncedAt;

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
    /** 접수할 때 돌려주기로 한 금액(원). */
    private Integer refundRequestedWon;

    @Column(length = 300)
    private String failReason;

    @CreationTimestamp
    private LocalDateTime createdAt;

    /** 환불을 접수했고 아직 취소되지 않았는지. */
    public boolean refundPending() {
        return refundRequestedAt != null && status == GamePayStatus.PAID;
    }

    public boolean refundHeld() {
        return Boolean.TRUE.equals(refundHold);
    }

    public int refunded() {
        return refundedAmount == null ? 0 : refundedAmount;
    }
}
