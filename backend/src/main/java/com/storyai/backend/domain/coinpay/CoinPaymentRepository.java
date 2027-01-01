package com.storyai.backend.domain.coinpay;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CoinPaymentRepository extends JpaRepository<CoinPayment, Long> {
    Optional<CoinPayment> findByOrderNo(String orderNo);

    Optional<CoinPayment> findByDaoutrx(String daoutrx);

    /** 환불을 접수하고 아직 취소하지 못한 결제(먼저 접수한 것부터). status 는 PAID 로 부른다. */
    List<CoinPayment> findByStatusAndRefundRequestedAtIsNotNullOrderByRefundRequestedAtAsc(CoinPayStatus status);
}
