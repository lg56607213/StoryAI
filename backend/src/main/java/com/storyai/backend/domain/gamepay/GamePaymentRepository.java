package com.storyai.backend.domain.gamepay;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GamePaymentRepository extends JpaRepository<GamePayment, Long> {

    Optional<GamePayment> findByOrderNo(String orderNo);

    Optional<GamePayment> findByDaoutrx(String daoutrx);
}
