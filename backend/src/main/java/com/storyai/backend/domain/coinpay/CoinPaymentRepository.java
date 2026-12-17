package com.storyai.backend.domain.coinpay;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CoinPaymentRepository extends JpaRepository<CoinPayment, Long> {
    Optional<CoinPayment> findByOrderNo(String orderNo);
}
