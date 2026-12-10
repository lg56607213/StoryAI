package com.storyai.backend.domain.support;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface RefundRequestRepository extends JpaRepository<RefundRequest, Long> {

    List<RefundRequest> findByAuthorIdentityOrderByCreatedAtDesc(String authorIdentity);

    List<RefundRequest> findTop300ByOrderByCreatedAtDesc();

    boolean existsByAuthorIdentityAndJobIdAndStatusIn(String authorIdentity, Long jobId, List<RefundRequest.Status> statuses);

    long countByStatus(RefundRequest.Status status);
}
