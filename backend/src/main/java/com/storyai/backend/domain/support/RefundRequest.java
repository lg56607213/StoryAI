package com.storyai.backend.domain.support;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

/**
 * 환불 요청 접수. 로그인 회원이 주문(동화책 제작 건)과 사유를 남기면 관리자가 확인해 처리 상태와 답변을 단다.
 * 실제 결제 취소는 관리자가 결제사 관리 화면에서 한다 — 여기는 접수·진행 상황 기록이다.
 */
@Entity
@Table(name = "refund_request")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class RefundRequest {

    public enum Status { RECEIVED, REVIEWING, DONE, REJECTED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 200)
    private String authorIdentity;

    @Column(nullable = false, length = 60)
    private String authorName;

    /** 환불 대상 동화책 주문(VideoJob id). 게임 결제 등 목록에 없는 건은 null + orderNote. */
    private Long jobId;

    /** 접수 시점의 주문 요약(제목·상품·금액) — 주문 정보가 바뀌어도 접수 내용은 남도록. */
    @Column(length = 300)
    private String orderSummary;

    @Column(nullable = false, length = 30)
    private String reason;

    @Column(nullable = false, length = 2000)
    private String detail;

    @Column(length = 120)
    private String contactEmail;

    @Column(length = 30)
    private String contactPhone;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Status status = Status.RECEIVED;

    /** 고객에게 보이는 처리 안내. */
    @Column(length = 2000)
    private String reply;

    @CreationTimestamp
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    public RefundRequest(String authorIdentity, String authorName, Long jobId, String orderSummary,
                         String reason, String detail, String contactEmail, String contactPhone) {
        this.authorIdentity = authorIdentity;
        this.authorName = authorName;
        this.jobId = jobId;
        this.orderSummary = orderSummary;
        this.reason = reason;
        this.detail = detail;
        this.contactEmail = contactEmail;
        this.contactPhone = contactPhone;
    }
}
