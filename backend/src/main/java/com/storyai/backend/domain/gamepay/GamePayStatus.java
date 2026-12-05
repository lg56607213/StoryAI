package com.storyai.backend.domain.gamepay;

/** 게임 결제 상태. READY(결제창 요청) → PAID(승인 확인) 또는 FAILED, 환불하면 REFUNDED(일부 환불 포함). */
public enum GamePayStatus {
    READY,
    PAID,
    FAILED,
    REFUNDED
}
