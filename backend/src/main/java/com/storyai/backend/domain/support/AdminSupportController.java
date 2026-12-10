package com.storyai.backend.domain.support;

import com.storyai.backend.auth.AdminGuard;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * 고객센터 관리자 API (/api/admin/support) — 관리자 로그인 세션만.
 * 공지 쓰기·고치기·숨기기, 질문에 답변·숨기기, 환불 요청 상태·답변 처리.
 */
@RestController
@RequestMapping("/api/admin/support")
@RequiredArgsConstructor
public class AdminSupportController {

    private final SupportPostRepository posts;
    private final RefundRequestRepository refunds;
    private final AdminGuard adminGuard;

    /** 관리자 탭 배지용: 답변 안 한 질문, 처리 안 한 환불 요청 수. */
    @GetMapping("/summary")
    public Map<String, Object> summary(Authentication auth) {
        adminGuard.require(auth);
        return Map.of(
                "unansweredQna", posts.countByKindAndHiddenFalseAndAnswerIsNull(SupportPost.Kind.QNA),
                "openRefunds", refunds.countByStatus(RefundRequest.Status.RECEIVED)
                        + refunds.countByStatus(RefundRequest.Status.REVIEWING));
    }

    // ───────── 공지·질문 ─────────

    @GetMapping("/posts")
    public Map<String, Object> list(@RequestParam String kind, @RequestParam(defaultValue = "0") int page,
                                    Authentication auth) {
        adminGuard.require(auth);
        Page<SupportPost> p = posts.findByKind(kindOf(kind), SupportController.pageOf(page));
        return SupportController.pageDto(p, p.getContent().stream().map(SupportController::detail).toList());
    }

    public record NoticeBody(String category, String title, String content, Boolean pinned) {
    }

    @PostMapping("/notices")
    public Map<String, Object> createNotice(@RequestBody NoticeBody b, Authentication auth) {
        adminGuard.require(auth);
        SupportPost x = new SupportPost(SupportPost.Kind.NOTICE, category(b.category()),
                SupportController.clip(SupportController.required(b.title(), "제목을 입력해 주세요."), 120),
                SupportController.clip(SupportController.required(b.content(), "내용을 입력해 주세요."), 5000),
                "TodayHero", "admin", false);
        x.setPinned(Boolean.TRUE.equals(b.pinned()));
        return SupportController.detail(posts.save(x));
    }

    @PutMapping("/notices/{id}")
    public Map<String, Object> updateNotice(@PathVariable Long id, @RequestBody NoticeBody b, Authentication auth) {
        adminGuard.require(auth);
        SupportPost x = find(id);
        if (x.getKind() != SupportPost.Kind.NOTICE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "공지만 고칠 수 있어요.");
        }
        x.setCategory(category(b.category()));
        x.setTitle(SupportController.clip(SupportController.required(b.title(), "제목을 입력해 주세요."), 120));
        x.setContent(SupportController.clip(SupportController.required(b.content(), "내용을 입력해 주세요."), 5000));
        x.setPinned(Boolean.TRUE.equals(b.pinned()));
        return SupportController.detail(posts.save(x));
    }

    public record AnswerBody(String answer) {
    }

    @PostMapping("/qna/{id}/answer")
    public Map<String, Object> answer(@PathVariable Long id, @RequestBody AnswerBody b, Authentication auth) {
        adminGuard.require(auth);
        SupportPost x = find(id);
        String a = SupportController.clip(SupportController.trim(b.answer()), 5000);
        x.setAnswer(a);
        x.setAnsweredAt(a != null ? LocalDateTime.now() : null);
        return SupportController.detail(posts.save(x));
    }

    /** 숨기기/다시 보이기(공지·질문 공통). */
    @PostMapping("/posts/{id}/hidden")
    public Map<String, Object> setHidden(@PathVariable Long id, @RequestParam boolean value, Authentication auth) {
        adminGuard.require(auth);
        SupportPost x = find(id);
        x.setHidden(value);
        return SupportController.detail(posts.save(x));
    }

    @DeleteMapping("/notices/{id}")
    public Map<String, Object> deleteNotice(@PathVariable Long id, Authentication auth) {
        adminGuard.require(auth);
        SupportPost x = find(id);
        if (x.getKind() != SupportPost.Kind.NOTICE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "질문은 지우지 않고 숨기기만 해요.");
        }
        posts.delete(x);
        return Map.of("deleted", id);
    }

    // ───────── 환불 요청 ─────────

    @GetMapping("/refunds")
    public List<Map<String, Object>> refundList(Authentication auth) {
        adminGuard.require(auth);
        return refunds.findTop300ByOrderByCreatedAtDesc().stream().map(r -> {
            Map<String, Object> m = new LinkedHashMap<>(SupportController.refundDto(r));
            m.put("authorName", r.getAuthorName());
            m.put("authorIdentity", r.getAuthorIdentity());
            m.put("contactEmail", r.getContactEmail());
            m.put("contactPhone", r.getContactPhone());
            return m;
        }).toList();
    }

    public record RefundUpdate(String status, String reply) {
    }

    @PostMapping("/refunds/{id}")
    public Map<String, Object> updateRefund(@PathVariable Long id, @RequestBody RefundUpdate b, Authentication auth) {
        adminGuard.require(auth);
        RefundRequest r = refunds.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "환불 요청을 찾을 수 없어요."));
        if (b.status() != null) {
            try {
                r.setStatus(RefundRequest.Status.valueOf(b.status()));
            } catch (IllegalArgumentException e) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "알 수 없는 상태예요.");
            }
        }
        r.setReply(SupportController.clip(SupportController.trim(b.reply()), 2000));
        return SupportController.refundDto(refunds.save(r));
    }

    private SupportPost find(Long id) {
        return posts.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없어요."));
    }

    private static SupportPost.Kind kindOf(String kind) {
        try {
            return SupportPost.Kind.valueOf(kind.toUpperCase());
        } catch (Exception e) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "kind 는 NOTICE 또는 QNA 예요.");
        }
    }

    private static String category(String c) {
        String t = SupportController.trim(c);
        return t == null ? "공지" : SupportController.clip(t, 20);
    }
}
