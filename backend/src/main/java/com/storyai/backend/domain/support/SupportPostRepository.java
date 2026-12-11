package com.storyai.backend.domain.support;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SupportPostRepository extends JpaRepository<SupportPost, Long> {

    /** 공개 목록: 숨김 제외, 고정글 먼저 → 최신순(정렬은 Pageable 로). */
    Page<SupportPost> findByKindAndHiddenFalse(SupportPost.Kind kind, Pageable pageable);

    /** 관리자 목록: 숨김 포함. */
    Page<SupportPost> findByKind(SupportPost.Kind kind, Pageable pageable);

    long countByKindAndHiddenFalseAndAnswerIsNull(SupportPost.Kind kind);
    /** 회원 탈퇴: 이 계정이 쓴 글. */
    java.util.List<SupportPost> findByAuthorIdentity(String authorIdentity);
}
