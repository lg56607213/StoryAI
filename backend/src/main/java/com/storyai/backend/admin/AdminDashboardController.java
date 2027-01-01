package com.storyai.backend.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.domain.payment.Payment;
import com.storyai.backend.domain.payment.PaymentRepository;
import com.storyai.backend.domain.payment.PaymentStatus;
import com.storyai.backend.domain.user.User;
import com.storyai.backend.domain.user.UserRepository;
import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.JobStatus;
import com.storyai.backend.domain.videojob.StoryTheme;
import com.storyai.backend.domain.videojob.VideoJob;
import com.storyai.backend.domain.videojob.VideoJobRepository;
import com.storyai.backend.pricing.Pricing;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * 관리자 페이지 첫 화면(현황판)이 한 번에 읽는 집계: 회원 가입(홈페이지·게임), 게임 캐릭터,
 * 결제 건수·금액, 책 생성 건수·판매 금액, 팔린 책의 주제·상품 구성, 게임 회원 목록(아이디).
 * 날짜는 모두 한국 시간 기준으로 묶는다.
 */
@RestController
@RequestMapping("/api/admin")
@RequiredArgsConstructor
public class AdminDashboardController {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");

    private final AdminGuard adminGuard;
    private final UserRepository userRepository;
    private final PaymentRepository paymentRepository;
    private final VideoJobRepository videoJobRepository;
    private final GameAdminClient gameAdminClient;
    private final com.storyai.backend.domain.gamepay.GamePaymentRepository gamePaymentRepository;

    /** 게임 친구 우편 신고 처리: op = done | mute */
    @org.springframework.web.bind.annotation.PostMapping("/game-mail-reports/{id}/{op}")
    public Map<String, Object> mailReport(@org.springframework.web.bind.annotation.PathVariable long id,
                                          @org.springframework.web.bind.annotation.PathVariable String op, Authentication auth) {
        adminGuard.require(auth);
        if (!"done".equals(op) && !"mute".equals(op)) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_REQUEST, "op");
        }
        try {
            JsonNode r = gameAdminClient.mailReport(id, op);
            return Map.of("ok", r != null && r.path("ok").asBoolean(false), "op", op);
        } catch (IllegalStateException | IllegalArgumentException e) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.BAD_GATEWAY, e.getMessage());
        }
    }

    @GetMapping("/dashboard")
    public Map<String, Object> dashboard(@RequestParam(defaultValue = "30") int days, Authentication auth) {
        adminGuard.require(auth);
        int range = Math.max(1, Math.min(days, 365));
        LocalDate today = LocalDate.now(KST);
        LocalDate from = today.minusDays(range - 1L);

        // 날짜별 칸: [홈페이지 가입, 게임 가입, 책 생성, 결제 건수, 결제 금액]
        Map<LocalDate, long[]> byDate = new TreeMap<>();
        for (int i = 0; i < range; i++) {
            byDate.put(from.plusDays(i), new long[5]);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("days", range);
        res.put("from", from.format(D));
        res.put("to", today.format(D));
        res.put("generatedAt", LocalDateTime.now(KST).format(DT));

        // ---------- 홈페이지 회원 ----------
        List<User> users = userRepository.findAll();
        long sitePeriod = 0, siteToday = 0;
        Map<String, Long> byProvider = new TreeMap<>();
        for (User u : users) {
            byProvider.merge(providerLabel(u.getProvider()), 1L, Long::sum);
            LocalDate d = kstDate(u.getCreatedAt());
            if (d == null) {
                continue;
            }
            if (!d.isBefore(from)) {
                sitePeriod++;
            }
            if (d.equals(today)) {
                siteToday++;
            }
            long[] b = byDate.get(d);
            if (b != null) {
                b[0]++;
            }
        }
        Map<String, Object> site = new LinkedHashMap<>();
        site.put("total", users.size());
        site.put("period", sitePeriod);
        site.put("today", siteToday);
        site.put("byProvider", rows(byProvider, "provider", "count"));

        // ---------- 게임 회원·캐릭터 (게임 서버에서 읽어 온다) ----------
        Map<String, Object> game = new LinkedHashMap<>();
        try {
            JsonNode g = gameAdminClient.summary();
            long gamePeriod = 0, gameToday = 0;
            List<Map<String, Object>> list = new ArrayList<>();
            for (JsonNode n : g.path("list")) {
                LocalDateTime created = fromMillis(n.path("created").asLong(0));
                LocalDate d = created == null ? null : created.toLocalDate();
                if (d != null) {
                    if (!d.isBefore(from)) {
                        gamePeriod++;
                    }
                    if (d.equals(today)) {
                        gameToday++;
                    }
                    long[] b = byDate.get(d);
                    if (b != null) {
                        b[1]++;
                    }
                }
                LocalDateTime played = fromMillis(n.path("played").asLong(0));
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("login", n.path("login").asText(""));
                // 간편가입 계정은 안에서만 쓰는 아이디 대신 가린 이름(구글 · ab***@gmail.com)을 보여 준다
                m.put("label", n.path("label").isTextual() && !n.path("label").asText().isBlank() ? n.path("label").asText() : null);
                m.put("createdAt", created == null ? null : created.format(DT));
                m.put("heroes", n.path("heroes").asInt(0));
                m.put("photoCharacters", n.path("sheets").asInt(0));
                m.put("drawn", n.path("gen_total").asInt(0));
                m.put("premium", n.path("premium").asInt(0) == 1);
                m.put("paidStars", n.path("paid").asInt(0));
                LocalDateTime pass = fromMillis(n.path("pass").asLong(0));
                m.put("passUntil", pass == null ? null : pass.format(DT));
                m.put("lastPlayedAt", played == null ? null : played.format(DT));
                list.add(m);
            }
            game.put("available", true);
            game.put("total", g.path("users").asLong(0));
            game.put("period", gamePeriod);
            game.put("today", gameToday);
            game.put("characters", g.path("heroes").asLong(0));
            game.put("photoCharacters", g.path("sheets").asLong(0));
            game.put("premium", g.path("premium").asLong(0));
            game.put("list", list);
            // 친구 우편 신고 (게임 서버 mail_reports)
            List<Map<String, Object>> reports = new ArrayList<>();
            for (JsonNode n : g.path("mailReports")) {
                Map<String, Object> r = new LinkedHashMap<>();
                r.put("id", n.path("id").asLong());
                r.put("reason", n.path("reason").asText("other"));
                r.put("body", n.path("body").isTextual() ? n.path("body").asText() : null);
                r.put("sticker", n.path("sticker").isTextual() ? n.path("sticker").asText() : null);
                LocalDateTime sent = fromMillis(n.path("sent_at").asLong(0)), at = fromMillis(n.path("created").asLong(0)), done = fromMillis(n.path("handled_at").asLong(0));
                r.put("sentAt", sent == null ? null : sent.format(DT));
                r.put("reportedAt", at == null ? null : at.format(DT));
                r.put("handledAt", done == null ? null : done.format(DT));
                r.put("action", n.path("action").isTextual() ? n.path("action").asText() : null);
                r.put("reporter", n.path("reporter").asText(""));
                r.put("reporterNick", n.path("reporter_nick").isTextual() ? n.path("reporter_nick").asText() : null);
                r.put("reported", n.path("reported").isTextual() ? n.path("reported").asText() : null);
                r.put("reportedNick", n.path("reported_nick").isTextual() ? n.path("reported_nick").asText() : null);
                r.put("reportedOff", n.path("reported_off").asInt(0) == 1);
                reports.add(r);
            }
            game.put("mailReports", reports);
            // 광고 링크(?c=이름)별 방문 → 가입 → 사진 캐릭터 → 결제 (게임 서버 track_daily, user_src)
            List<Map<String, Object>> sources = new ArrayList<>();
            for (JsonNode n : g.path("track").path("sources")) {
                Map<String, Object> s = new LinkedHashMap<>();
                s.put("src", n.path("src").asText(""));
                for (String k : List.of("visit", "signups", "photos", "lock", "store", "payers", "won")) {
                    s.put(k, n.path(k).asLong(0));
                }
                sources.add(s);
            }
            game.put("sources", sources);
            // 날짜 · 링크별 (기간을 골라 보는 표). 옛 게임 서버에는 없어서 빈 목록이 된다
            List<Map<String, Object>> sourceDays = new ArrayList<>();
            for (JsonNode n : g.path("track").path("days")) {
                Map<String, Object> s = new LinkedHashMap<>();
                s.put("day", n.path("day").asText(""));
                s.put("src", n.path("src").asText(""));
                for (String k : List.of("visit", "signups", "payers", "won")) {
                    s.put(k, n.path(k).asLong(0));
                }
                sourceDays.add(s);
            }
            game.put("sourceDays", sourceDays);
        } catch (Exception e) {
            game.put("available", false);
            game.put("error", e.getMessage());
            game.put("list", List.of());
        }

        // ---------- 책 ----------
        List<VideoJob> jobs = videoJobRepository.findAll();
        Map<Long, VideoJob> jobById = new HashMap<>();
        long bookPeriod = 0, bookToday = 0, bookCompleted = 0, bookFailed = 0;
        Map<String, long[]> byTheme = new LinkedHashMap<>(); // [만든 수, 팔린 수, 금액]
        Map<String, String> themeGroup = new HashMap<>();
        for (VideoJob j : jobs) {
            jobById.put(j.getId(), j);
            if (j.getStatus() == JobStatus.COMPLETED) {
                bookCompleted++;
            } else if (j.getStatus() == JobStatus.FAILED) {
                bookFailed++;
            }
            String theme = themeLabel(j);
            themeGroup.putIfAbsent(theme, themeGroupLabel(j));
            byTheme.computeIfAbsent(theme, k -> new long[3])[0]++;
            LocalDate d = kstDate(j.getCreatedAt());
            if (d == null) {
                continue;
            }
            if (!d.isBefore(from)) {
                bookPeriod++;
            }
            if (d.equals(today)) {
                bookToday++;
            }
            long[] b = byDate.get(d);
            if (b != null) {
                b[2]++;
            }
        }

        // ---------- 결제 ----------
        List<Payment> payments = paymentRepository.findAll();
        long paidCount = 0, paidAmount = 0, periodCount = 0, periodAmount = 0, todayCount = 0, todayAmount = 0;
        long canceledCount = 0, canceledAmount = 0, readyCount = 0, failedCount = 0;
        Map<String, long[]> byProduct = new LinkedHashMap<>(); // [건수, 금액]
        List<Map<String, Object>> recent = new ArrayList<>();
        payments.sort(Comparator.comparing(
                (Payment p) -> p.getPaidAt() != null ? p.getPaidAt() : p.getCreatedAt(),
                Comparator.nullsFirst(Comparator.naturalOrder())).reversed());
        for (Payment p : payments) {
            VideoJob j = jobById.get(p.getVideoJobId());
            PaymentStatus st = p.getStatus();
            if (st == PaymentStatus.PAID) {
                paidCount++;
                paidAmount += p.getAmount();
                LocalDate d = kstDate(p.getPaidAt() != null ? p.getPaidAt() : p.getCreatedAt());
                if (d != null) {
                    if (!d.isBefore(from)) {
                        periodCount++;
                        periodAmount += p.getAmount();
                    }
                    if (d.equals(today)) {
                        todayCount++;
                        todayAmount += p.getAmount();
                    }
                    long[] b = byDate.get(d);
                    if (b != null) {
                        b[3]++;
                        b[4] += p.getAmount();
                    }
                }
                if (j != null) {
                    long[] t = byTheme.computeIfAbsent(themeLabel(j), k -> new long[3]);
                    t[1]++;
                    t[2] += p.getAmount();
                    long[] pr = byProduct.computeIfAbsent(productLabel(j), k -> new long[2]);
                    pr[0]++;
                    pr[1] += p.getAmount();
                }
            } else if (st == PaymentStatus.CANCELED) {
                canceledCount++;
                canceledAmount += p.getAmount();
            } else if (st == PaymentStatus.READY) {
                readyCount++;
            } else if (st == PaymentStatus.FAILED) {
                failedCount++;
            }
            if ((st == PaymentStatus.PAID || st == PaymentStatus.CANCELED) && recent.size() < 100) {
                Map<String, Object> m = new LinkedHashMap<>();
                LocalDateTime at = kst(p.getPaidAt() != null ? p.getPaidAt() : p.getCreatedAt());
                m.put("at", at == null ? null : at.format(DT));
                m.put("orderNo", p.getOrderNo());
                m.put("amount", p.getAmount());
                m.put("status", st.name());
                m.put("card", p.getCardName());
                m.put("coupon", p.getCouponCode());
                m.put("buyer", j == null ? null : j.getRequesterEmail());
                m.put("title", j == null ? null : j.getGeneratedTitle());
                m.put("theme", j == null ? null : themeLabel(j));
                m.put("product", j == null ? null : productLabel(j));
                recent.add(m);
            }
        }

        Map<String, Object> pay = new LinkedHashMap<>();
        pay.put("paidCount", paidCount);
        pay.put("paidAmount", paidAmount);
        pay.put("periodCount", periodCount);
        pay.put("periodAmount", periodAmount);
        pay.put("todayCount", todayCount);
        pay.put("todayAmount", todayAmount);
        pay.put("canceledCount", canceledCount);
        pay.put("canceledAmount", canceledAmount);
        pay.put("readyCount", readyCount);
        pay.put("failedCount", failedCount);
        pay.put("recent", recent);

        Map<String, Object> books = new LinkedHashMap<>();
        books.put("total", jobs.size());
        books.put("period", bookPeriod);
        books.put("today", bookToday);
        books.put("completed", bookCompleted);
        books.put("failed", bookFailed);
        books.put("soldCount", paidCount);   // 지금 결제는 모두 책 결제다
        books.put("soldAmount", paidAmount);

        List<Map<String, Object>> themes = new ArrayList<>();
        for (Map.Entry<String, long[]> e : byTheme.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("label", e.getKey());
            m.put("group", themeGroup.getOrDefault(e.getKey(), "기타"));
            m.put("created", e.getValue()[0]);
            m.put("sold", e.getValue()[1]);
            m.put("amount", e.getValue()[2]);
            themes.add(m);
        }
        themes.sort(Comparator.<Map<String, Object>>comparingLong(m -> (long) m.get("sold"))
                .thenComparingLong(m -> (long) m.get("created")).reversed());

        List<Map<String, Object>> products = new ArrayList<>();
        for (Map.Entry<String, long[]> e : byProduct.entrySet()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("label", e.getKey());
            m.put("sold", e.getValue()[0]);
            m.put("amount", e.getValue()[1]);
            products.add(m);
        }
        products.sort(Comparator.<Map<String, Object>>comparingLong(m -> (long) m.get("sold")).reversed());

        List<Map<String, Object>> daily = new ArrayList<>();
        for (Map.Entry<LocalDate, long[]> e : byDate.entrySet()) {
            long[] v = e.getValue();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", e.getKey().format(D));
            m.put("siteSignups", v[0]);
            m.put("gameSignups", v[1]);
            m.put("books", v[2]);
            m.put("payCount", v[3]);
            m.put("payAmount", v[4]);
            daily.add(m);
        }

        res.put("site", site);
        res.put("game", game);
        res.put("payments", pay);
        res.put("gamePayments", gamePayments(from, today));
        res.put("books", books);
        res.put("themes", themes);
        res.put("products", products);
        res.put("daily", daily);
        return res;
    }

    /** 게임 결제(별 충전 · 이야기 이용권). 책 결제와 따로 센다. 금액은 결제액에서 환불액을 뺀 값. */
    private Map<String, Object> gamePayments(LocalDate from, LocalDate today) {
        long paidCount = 0, paidAmount = 0, periodCount = 0, periodAmount = 0, refundedCount = 0, refundedAmount = 0, ungranted = 0;
        List<Map<String, Object>> recent = new ArrayList<>();
        List<com.storyai.backend.domain.gamepay.GamePayment> all = new ArrayList<>(gamePaymentRepository.findAll());
        all.sort(Comparator.comparing(com.storyai.backend.domain.gamepay.GamePayment::getId).reversed());
        for (com.storyai.backend.domain.gamepay.GamePayment p : all) {
            var st = p.getStatus();
            if (st != com.storyai.backend.domain.gamepay.GamePayStatus.PAID
                    && st != com.storyai.backend.domain.gamepay.GamePayStatus.REFUNDED) {
                continue;
            }
            long net = p.getAmount() - p.refunded();
            paidCount++;
            paidAmount += net;
            if (p.getPaidAt() != null && !p.getPaidAt().toLocalDate().isBefore(from)) {
                periodCount++;
                periodAmount += net;
            }
            if (st == com.storyai.backend.domain.gamepay.GamePayStatus.REFUNDED) {
                refundedCount++;
                refundedAmount += p.refunded();
            } else if (p.getGrantedAt() == null) {
                ungranted++;
            }
            if (recent.size() < 100) {
                recent.add(com.storyai.backend.game.GamePayController.view(p));
            }
        }
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("paidCount", paidCount);
        m.put("paidAmount", paidAmount);
        m.put("periodCount", periodCount);
        m.put("periodAmount", periodAmount);
        m.put("refundedCount", refundedCount);
        m.put("refundedAmount", refundedAmount);
        m.put("ungranted", ungranted);
        m.put("recent", recent);
        return m;
    }

    // ---------- 도우미 ----------

    /** 서버 시각(LocalDateTime, 서버 시간대)으로 저장된 값을 한국 시간으로 바꾼다. */
    private static LocalDateTime kst(LocalDateTime t) {
        return t == null ? null : t.atZone(ZoneId.systemDefault()).withZoneSameInstant(KST).toLocalDateTime();
    }

    private static LocalDate kstDate(LocalDateTime t) {
        LocalDateTime k = kst(t);
        return k == null ? null : k.toLocalDate();
    }

    private static LocalDateTime fromMillis(long ms) {
        return ms <= 0 ? null : LocalDateTime.ofInstant(Instant.ofEpochMilli(ms), KST);
    }

    private static String providerLabel(String provider) {
        if (provider == null) {
            return "기타";
        }
        return switch (provider) {
            case "google" -> "구글";
            case "kakao" -> "카카오";
            case "test" -> "테스트 계정";
            default -> provider;
        };
    }

    /** 책의 주제(카테고리). 고른 주제가 없고 직접 적은 주제면 "직접 입력". */
    static String themeLabel(VideoJob j) {
        StoryTheme t = j.getStoryTheme();
        if (t != null) {
            return t.getLabel();
        }
        boolean custom = j.getCustomTheme() != null && !j.getCustomTheme().isBlank();
        return custom ? "직접 입력" : "기타";
    }

    private static String themeGroupLabel(VideoJob j) {
        StoryTheme t = j.getStoryTheme();
        if (t == null) {
            return "기타";
        }
        return t.getCategory() == StoryTheme.Category.HABIT ? "생활 습관" : "배경·모험";
    }

    /** 팔린 상품 구성: PDF/양장본 + 영상 포함 여부 + 쪽수 + 영어 포함 여부. */
    static String productLabel(VideoJob j) {
        StringBuilder sb = new StringBuilder(Pricing.includesPhysical(j) ? "양장본" : "PDF");
        if (Pricing.includesVideo(j)) {
            sb.append(" + 영상");
        }
        if (j.getBookPages() != null) {
            sb.append(" · ").append(j.getBookPages()).append("장면");
        }
        if (j.getBookLanguage() == BookLanguage.KO_EN) {
            sb.append(" · 한글+영어");
        }
        return sb.toString();
    }

    private static List<Map<String, Object>> rows(Map<String, Long> src, String key, String value) {
        List<Map<String, Object>> out = new ArrayList<>();
        src.forEach((k, v) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put(key, k);
            m.put(value, v);
            out.add(m);
        });
        return out;
    }
}
