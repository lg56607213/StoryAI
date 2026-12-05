package com.storyai.backend.identity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import jakarta.persistence.UniqueConstraint;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * 본인인증을 마쳤다는 기록. 이름·생일·전화번호·CI 원문은 저장하지 않는다.
 * 남기는 것: 어느 서비스의 어느 계정인지, CI 를 비밀 값으로 감싼 값(같은 사람인지 가리는 데만 쓴다), 태어난 해, 성인 여부, 인증한 때.
 */
@Entity
@Table(name = "identity_verification", uniqueConstraints = {
        @UniqueConstraint(name = "uk_identity_person", columnNames = {"service", "ci_hash"}),
        @UniqueConstraint(name = "uk_identity_account", columnNames = {"service", "account_key"})})
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class IdentityRecord {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** game | site */
    @Column(nullable = false, length = 10)
    private String service;

    /** 게임은 계정 아이디, 홈페이지는 로그인 식별 키(이메일 또는 제공자:번호). */
    @Column(name = "account_key", nullable = false, length = 190)
    private String accountKey;

    @Column(name = "ci_hash", nullable = false, length = 64)
    private String ciHash;

    @Column(name = "birth_year")
    private Integer birthYear;

    @Column(nullable = false)
    private boolean adult;

    @Column(name = "verified_at", nullable = false)
    private LocalDateTime verifiedAt;

    public IdentityRecord(String service, String accountKey) {
        this.service = service;
        this.accountKey = accountKey;
    }
}
