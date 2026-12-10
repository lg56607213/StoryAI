package com.storyai.backend.domain.support;

import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.auth.LoginIdentity;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import com.storyai.backend.notify.EmailNotifier;
import com.storyai.backend.pricing.Pricing;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.format.DateTimeFormatter;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * 고객센터 공개 API (/api/support).
 * - GET  /notices, /notices/{id}           공지사항 게시판(공개)
 * - GET  /qna, /qna/{id}                   묻고 답하기 목록(공개, 비밀글은 제목만)·상세(비밀글은 작성자·관리자만)
 * - POST /qna                              질문 쓰기(로그인)
 * - GET  /refunds/orders                   환불 요청할 수 있는 내 주문(로그인)
 * - GET  /refunds/mine, POST /refunds      내 환불 요청 목록·접수(로그인)
 */
@Slf4j
@RestController
@RequestMapping("/api/support")
@RequiredArgsConstructor
public class SupportController {

    static final DateTimeFormatter D = DateTimeFormatter.ofPattern("yyyy.MM.dd");
    static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");
    static final Set<String> QNA_CATEGORIES = Set.of("동화책", "게임", "결제", "배송", "계정", "기타");
    static final Set<String> REFUND_REASONS = Set.of("단순 변심", "그림·내용 불만족", "제작 오류", "배송 문제", "중복 결제", "기타");
    private static final int PAGE_SIZE = 15;

    private final SupportPostRepository posts;
    private final RefundRequestRepository refunds;
    private final VideoJobRepository videoJobs;
    private final AdminGuard adminGuard;
    private final EmailNotifier emailNotifier;

    /** 새 질문·환불 요청이 오면 알림을 받을 운영자 이메일(비우면 보내지 않음). */
    @Value("${storyai.support.notify-email:}")
    private String notifyEmail;

    // ───────── 공지사항 ─────────

    @GetMapping("/notices")
    public Map<String, Object> notices(@RequestParam(defaultValue = "0") int page) {
        Page<SupportPost> p = posts.findByKindAndHiddenFalse(SupportPost.Kind.NOTICE, pageOf(page));
        return pageDto(p, p.getContent().stream().map(x -> listItem(x, true)).toList());
    }

    @GetMapping("/notices/{id}")
    public Map<String, Object> notice(@PathVariable Long id) {
        SupportPost x = find(id, SupportPost.Kind.NOTICE);
        x.setViews(x.getViews() + 1);
        posts.save(x);
        return detail(x);
    }

    // ───────── 묻고 답하기 ─────────

    @GetMapping("/qna")
    public Map<String, Object> qnaList(@RequestParam(defaultValue = "0") int page, Authentication auth) {
        String me = LoginIdentity.identityOf(auth);
        boolean admin = adminGuard.isAdmin(auth);
        Page<SupportPost> p = posts.findByKindAndHiddenFalse(SupportPost.Kind.QNA, pageOf(page));
        return pageDto(p, p.getContent().stream().map(x -> listItem(x, canRead(x, me, admin))).toList());
    }

    @GetMapping("/qna/{id}")
    public Map<String, Object> qna(@PathVariable Long id, Authentication auth) {
        SupportPost x = find(id, SupportPost.Kind.QNA);
        if (!canRead(x, LoginIdentity.identityOf(auth), adminGuard.isAdmin(auth))) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "비밀글은 작성자만 볼 수 있어요.");
        }
        return detail(x);
    }

    public record QnaRequest(String category, String title, String content, Boolean secret) {
    }

    @PostMapping("/qna")
    public Map<String, Object> ask(@RequestBody QnaRequest req, Authentication auth) {
        String me = requireLogin(auth, "질문은 로그인 후 남길 수 있어요.");
        String category = req.category() != null && QNA_CATEGORIES.contains(req.category()) ? req.category() : "기타";
        String title = clip(required(req.title(), "제목을 입력해 주세요."), 120);
        String content = clip(required(req.content(), "내용을 입력해 주세요."), 5000);
        SupportPost saved = posts.save(new SupportPost(SupportPost.Kind.QNA, category, title, content,
                maskName(LoginIdentity.nameOf(auth)), me, req.secret() == null || req.secret()));
        notifyOps("[TodayHero] 새 질문: " + title, "분류: " + category + "\n\n" + content
                + "\n\n관리자 화면에서 답변: https://www.todayhero.co.kr/admin");
        return detail(saved);
    }

    // ───────── 환불 요청 ─────────

    /** 환불 요청서에서 고를 수 있는 내 주문(결제 확정된 동화책). */
    @GetMapping("/refunds/orders")
    public List<Map<String, Object>> refundableOrders(Authentication auth) {
        String me = requireLogin(auth, "로그인이 필요해요.");
        return videoJobs.findByRequesterEmailOrderByCreatedAtDesc(me).stream()
                .filter(j -> j.getConfirmedAt() != null)
                .map(j -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", j.getId());
                    m.put("label", orderSummary(j));
                    m.put("confirmedAt", j.getConfirmedAt().format(D));
                    return m;
                })
                .toList();
    }

    @GetMapping("/refunds/mine")
    public List<Map<String, Object>> myRefunds(Authentication auth) {
        String me = requireLogin(auth, "로그인이 필요해요.");
        return refunds.findByAuthorIdentityOrderByCreatedAtDesc(me).stream().map(SupportController::refundDto).toList();
    }

    public record RefundBody(Long jobId, String orderNote, String reason, String detail, String contactEmail,
                             String contactPhone, Boolean agree) {
    }

    @PostMapping("/refunds")
    public Map<String, Object> requestRefund(@RequestBody RefundBody req, Authentication auth) {
        String me = requireLogin(auth, "환불 요청은 로그인 후 할 수 있어요.");
        if (req.agree() == null || !req.agree()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "환불 규정 확인에 동의해 주세요.");
        }
        String reason = req.reason() != null && REFUND_REASONS.contains(req.reason()) ? req.reason() : null;
        if (reason == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "환불 사유를 골라 주세요.");
        }
        String detail = clip(required(req.detail(), "자세한 내용을 적어 주세요."), 2000);
        String email = clip(trim(req.contactEmail()), 120);
        String phone = clip(trim(req.contactPhone()), 30);
        if (email == null && phone == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "연락받을 이메일이나 전화번호를 남겨 주세요.");
        }

        String summary;
        Long jobId = req.jobId();
        if (jobId != null) {
            VideoJob j = videoJobs.findById(jobId)
                    .filter(v -> me.equals(v.getRequesterEmail()) && v.getConfirmedAt() != null)
                    .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "내 주문에서 골라 주세요."));
            boolean open = refunds.existsByAuthorIdentityAndJobIdAndStatusIn(me, jobId,
                    List.of(RefundRequest.Status.RECEIVED, RefundRequest.Status.REVIEWING));
            if (open) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "이 주문은 이미 환불 요청을 처리하고 있어요.");
            }
            summary = orderSummary(j);
        } else {
            summary = clip(required(req.orderNote(), "환불할 주문을 고르거나 주문 내용을 적어 주세요."), 300);
        }

        RefundRequest saved = refunds.save(new RefundRequest(me, maskName(LoginIdentity.nameOf(auth)), jobId,
                summary, reason, detail, email, phone));
        notifyOps("[TodayHero] 환불 요청 #" + saved.getId(), "주문: " + summary + "\n사유: " + reason
                + "\n연락처: " + (email != null ? email : "") + " " + (phone != null ? phone : "")
                + "\n\n" + detail + "\n\n관리자 화면: https://www.todayhero.co.kr/admin");
        return refundDto(saved);
    }

    // ───────── helpers ─────────

    static String orderSummary(VideoJob j) {
        String type = j.isPhysicalBookRequested() ? "실물책" : j.isVideoIncluded() ? "PDF+영상" : "PDF";
        Integer price = Pricing.priceKrw(j);
        String title = j.getGeneratedTitle() != null ? j.getGeneratedTitle() : "동화책 #" + j.getId();
        return title + " · " + type + (j.getBookPages() != null ? " " + j.getBookPages() + "쪽" : "")
                + (price != null ? String.format(" · %,d원", price) : "");
    }

    static Map<String, Object> refundDto(RefundRequest r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("jobId", r.getJobId());
        m.put("orderSummary", r.getOrderSummary());
        m.put("reason", r.getReason());
        m.put("detail", r.getDetail());
        m.put("status", r.getStatus().name());
        m.put("reply", r.getReply());
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().format(DT) : null);
        m.put("updatedAt", r.getUpdatedAt() != null ? r.getUpdatedAt().format(DT) : null);
        return m;
    }

    static Map<String, Object> listItem(SupportPost x, boolean readable) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", x.getId());
        m.put("category", x.getCategory());
        m.put("title", readable || !x.isSecret() ? x.getTitle() : "비밀글입니다");
        m.put("secret", x.isSecret());
        m.put("readable", readable);
        m.put("pinned", x.isPinned());
        m.put("answered", x.isAnswered());
        m.put("authorName", x.getAuthorName());
        m.put("views", x.getViews());
        m.put("createdAt", x.getCreatedAt() != null ? x.getCreatedAt().format(D) : null);
        return m;
    }

    static Map<String, Object> detail(SupportPost x) {
        Map<String, Object> m = listItem(x, true);
        m.put("content", x.getContent());
        m.put("answer", x.getAnswer());
        m.put("answeredAt", x.getAnsweredAt() != null ? x.getAnsweredAt().format(DT) : null);
        m.put("hidden", x.isHidden());
        return m;
    }

    static Map<String, Object> pageDto(Page<?> p, List<Map<String, Object>> items) {
        return Map.of("items", items, "page", p.getNumber(), "totalPages", p.getTotalPages(),
                "total", p.getTotalElements());
    }

    static PageRequest pageOf(int page) {
        return PageRequest.of(Math.max(0, page), PAGE_SIZE,
                Sort.by(Sort.Order.desc("pinned"), Sort.Order.desc("createdAt")));
    }

    private SupportPost find(Long id, SupportPost.Kind kind) {
        return posts.findById(id)
                .filter(x -> x.getKind() == kind && !x.isHidden())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "글을 찾을 수 없어요."));
    }

    private static boolean canRead(SupportPost x, String me, boolean admin) {
        return !x.isSecret() || admin || (me != null && me.equals(x.getAuthorIdentity()));
    }

    private static String requireLogin(Authentication auth, String message) {
        String me = LoginIdentity.identityOf(auth);
        if (me == null || me.isBlank()) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, message);
        }
        return me;
    }

    /** 목록에 실명이 그대로 나가지 않게 가운데 글자를 가린다(홍길동 → 홍*동, 김철 → 김*). */
    static String maskName(String name) {
        String n = name == null || name.isBlank() ? "회원" : name.trim();
        if (n.equals("회원") || n.length() < 2) {
            return n;
        }
        if (n.length() == 2) {
            return n.charAt(0) + "*";
        }
        return n.charAt(0) + "*".repeat(n.length() - 2) + n.charAt(n.length() - 1);
    }

    static String required(String s, String message) {
        String t = trim(s);
        if (t == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
        }
        return t;
    }

    static String trim(String s) {
        if (s == null) {
            return null;
        }
        String t = s.trim();
        return t.isEmpty() ? null : t;
    }

    static String clip(String s, int max) {
        return s == null || s.length() <= max ? s : s.substring(0, max);
    }

    private void notifyOps(String subject, String body) {
        if (notifyEmail == null || notifyEmail.isBlank() || !emailNotifier.isConfigured()) {
            return;
        }
        try {
            emailNotifier.sendSimple(notifyEmail, subject, body);
        } catch (Exception e) {
            log.warn("고객센터 알림 메일 실패: {}", e.getMessage());
        }
    }
}
