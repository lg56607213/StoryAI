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

import java.time.LocalDateTime;

/**
 * 고객센터 게시글. 한 테이블에 두 종류를 담는다.
 * - NOTICE: 공지사항 게시판. 관리자만 쓴다. pinned=true 면 목록 맨 위에 고정.
 * - QNA: 묻고 답하기. 로그인 회원이 쓰고 관리자가 answer 를 단다. secret=true 면 작성자·관리자만 본문을 본다.
 * hidden=true 면 목록·상세에서 숨김(삭제 대신 쓰는 레버).
 */
@Entity
@Table(name = "support_post")
@Getter
@Setter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class SupportPost {

    public enum Kind { NOTICE, QNA }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 16)
    private Kind kind;

    /** 질문 분류(동화책·게임·결제·배송·기타). 공지는 공지·이벤트 등. */
    @Column(length = 20)
    private String category;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, length = 5000)
    private String content;

    @Column(nullable = false, length = 60)
    private String authorName;

    /** 작성자 식별 키(LoginIdentity.identityOf). 공지는 "admin". */
    @Column(length = 200)
    private String authorIdentity;

    @Column(nullable = false)
    private boolean secret = false;

    @Column(nullable = false)
    private boolean pinned = false;

    @Column(nullable = false)
    private boolean hidden = false;

    @Column(length = 5000)
    private String answer;

    private LocalDateTime answeredAt;

    @Column(nullable = false)
    private int views = 0;

    @CreationTimestamp
    private LocalDateTime createdAt;

    public SupportPost(Kind kind, String category, String title, String content,
                       String authorName, String authorIdentity, boolean secret) {
        this.kind = kind;
        this.category = category;
        this.title = title;
        this.content = content;
        this.authorName = authorName;
        this.authorIdentity = authorIdentity;
        this.secret = secret;
    }

    public boolean isAnswered() {
        return answer != null && !answer.isBlank();
    }
}
