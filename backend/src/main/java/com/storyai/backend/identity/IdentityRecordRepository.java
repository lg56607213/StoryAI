package com.storyai.backend.identity;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface IdentityRecordRepository extends JpaRepository<IdentityRecord, Long> {
    Optional<IdentityRecord> findByServiceAndCiHash(String service, String ciHash);

    Optional<IdentityRecord> findByServiceAndAccountKey(String service, String accountKey);
}
