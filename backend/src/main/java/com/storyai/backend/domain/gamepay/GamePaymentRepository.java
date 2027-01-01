package com.storyai.backend.domain.gamepay;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface GamePaymentRepository extends JpaRepository<GamePayment, Long> {

    Optional<GamePayment> findByOrderNo(String orderNo);

    Optional<GamePayment> findByDaoutrx(String daoutrx);

    /** 환불을 접수하고 아직 취소하지 못한 결제(먼저 접수한 것부터). status 는 PAID 로 부른다. */
    List<GamePayment> findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(GamePayStatus status);
}
