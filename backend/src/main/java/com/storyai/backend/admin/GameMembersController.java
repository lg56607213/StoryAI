package com.storyai.backend.admin;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.auth.AdminGuard;
import com.storyai.backend.domain.gamepay.GamePayStatus;
import com.storyai.backend.domain.gamepay.GamePayment;
import com.storyai.backend.domain.gamepay.GamePaymentRepository;
import com.storyai.backend.game.GamePayController;
import com.storyai.backend.game.GameProduct;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * 관리자 페이지 '히어로 탐험대' 탭: 가입한 회원, 결제, 최근 접속.
 * 회원과 접속 기록은 게임 서버에서 읽고, 웹 결제는 이 서버의 game_payment 에서 읽는다. 앱(구글·애플) 결제는 게임 서버 주문에만 있다.
 * 게임 서버가 대답하지 않아도 결제는 보여 준다. 날짜는 모두 한국 시간. 아이 이름·사진·보호자 이메일은 받지도 보내지도 않는다.
 */
@RestController
@RequiredArgsConstructor
public class GameMembersController {

    private static final ZoneId KST = ZoneId.of("Asia/Seoul");
    private static final DateTimeFormatter D = DateTimeFormatter.ofPattern("yyyy-MM-dd");
    private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy.MM.dd HH:mm");
    private static final int PAY_ROWS = 300;
    /** 결제창만 열고 끝나지 않은 주문은 이 날수 안의 것만 보여 준다. */
    private static final int UNFINISHED_DAYS = 7;

    private final AdminGuard adminGuard;
    private final GameAdminClient game;
    private final GamePaymentRepository payments;

    /** 날짜별 칸 */
    private static final class Day {
        long signups, visitors, payCount, payAmount;
    }

    @GetMapping("/api/admin/game")
    public Map<String, Object> game(@RequestParam(defaultValue = "30") int days, Authentication auth) {
        adminGuard.require(auth);
        int range = Math.max(1, Math.min(days, 365));
        LocalDate today = LocalDate.now(KST);
        LocalDate from = today.minusDays(range - 1L);
        Map<LocalDate, Day> byDay = new TreeMap<>();
        for (int i = 0; i < range; i++) {
            byDay.put(from.plusDays(i), new Day());
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("days", range);
        res.put("from", from.format(D));
        res.put("to", today.format(D));
        res.put("today", today.format(D));
        res.put("generatedAt", LocalDateTime.now(KST).format(DT));

        List<Map<String, Object>> storePays = new ArrayList<>();
        res.put("members", members(byDay, storePays));
        res.put("payments", payments(byDay, storePays));

        List<Map<String, Object>> daily = new ArrayList<>();
        byDay.forEach((d, v) -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("date", d.format(D));
            m.put("signups", v.signups);
            m.put("visitors", v.visitors);
            m.put("payCount", v.payCount);
            m.put("payAmount", v.payAmount);
            daily.add(m);
        });
        res.put("daily", daily);
        return res;
    }

    private Map<String, Object> members(Map<LocalDate, Day> byDay, List<Map<String, Object>> storePays) {
        Map<String, Object> out = new LinkedHashMap<>();
        List<Map<String, Object>> list = new ArrayList<>();
        List<Map<String, Object>> access = new ArrayList<>();
        JsonNode g;
        try {
            g = game.members();
        } catch (RuntimeException e) {
            out.put("available", false);
            out.put("error", e.getMessage());
            out.put("list", list);
            out.put("access", access);
            return out;
        }
        for (JsonNode n : g.path("list")) {
            LocalDateTime created = kst(n.path("created"));
            if (created != null && byDay.containsKey(created.toLocalDate())) {
                byDay.get(created.toLocalDate()).signups++;
            }
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("login", n.path("login").asText(""));
            m.put("label", text(n.path("label")));
            m.put("provider", provider(text(n.path("provider"))));
            m.put("createdAt", format(created));
            m.put("seenAt", format(kst(n.path("seen"))));
            m.put("loginAt", format(kst(n.path("login_at"))));
            m.put("todayMinutes", (n.path("today_sec").asLong(0) + 59) / 60);
            m.put("heroes", n.path("heroes").asInt(0));
            m.put("photoCharacters", n.path("sheets").asInt(0));
            m.put("premium", n.path("premium").asInt(0) == 1);
            m.put("paidStars", n.path("stars").asInt(0));
            m.put("passUntil", format(kst(n.path("pass"))));
            m.put("paidAmount", n.path("won").asLong(0));
            m.put("payCount", n.path("pays").asLong(0));
            m.put("source", text(n.path("src")));
            list.add(m);
        }
        for (JsonNode n : g.path("access")) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("at", format(kst(n.path("at"))));
            m.put("login", n.path("login").asText(""));
            m.put("label", text(n.path("label")));
            m.put("how", n.path("how").asText("open"));
            access.add(m);
        }
        for (JsonNode n : g.path("days")) {
            Day d = byDay.get(LocalDate.parse(n.path("day").asText(), D));
            if (d != null) {
                d.visitors = n.path("n").asLong(0);
            }
        }
        for (JsonNode n : g.path("store")) {
            LocalDateTime at = kst(n.path("paid_at"));
            boolean refunded = "refunded".equals(n.path("status").asText());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("orderNo", n.path("id").asText());
            m.put("login", n.path("login").asText(""));
            m.put("product", GameProduct.labelOf(n.path("product").asText()));
            m.put("amount", n.path("won").asInt(0));
            m.put("status", refunded ? "REFUNDED" : "PAID");
            m.put("paidAt", format(at));
            m.put("granted", true);
            m.put("refundedAmount", n.path("refund_won").asInt(0));
            m.put("refundedStars", 0);
            m.put("refundedAt", format(kst(n.path("refunded_at"))));
            m.put("refundSynced", true);
            m.put("cardName", "apple".equals(n.path("channel").asText()) ? "애플" : "구글 플레이");
            m.put("note", null);
            m.put("store", true); // 환불은 스토어에서 한다
            storePays.add(m);
        }
        out.put("available", true);
        out.put("list", list);
        out.put("access", access);
        out.put("since", format(kst(g.path("since"))));
        return out;
    }

    private Map<String, Object> payments(Map<LocalDate, Day> byDay, List<Map<String, Object>> storePays) {
        List<GamePayment> all = new ArrayList<>(payments.findAll());
        all.sort(Comparator.comparing(GamePayment::getId).reversed());
        List<Map<String, Object>> list = new ArrayList<>(storePays);
        List<Map<String, Object>> unfinished = new ArrayList<>();
        LocalDateTime recent = LocalDateTime.now(KST).minusDays(UNFINISHED_DAYS);
        for (GamePayment p : all) {
            Map<String, Object> m = GamePayController.view(p);
            // view 는 서버 시각 그대로라, 여기서는 한국 시간으로 바꿔 넣는다
            m.put("paidAt", format(kst(p.getPaidAt())));
            m.put("refundedAt", format(kst(p.getRefundedAt())));
            m.remove("vaccount");
            m.put("store", false);
            LocalDateTime made = kst(p.getCreatedAt());
            m.put("createdAt", format(made));
            if (p.getStatus() == GamePayStatus.PAID || p.getStatus() == GamePayStatus.REFUNDED) {
                list.add(m);
            } else if (made != null && made.isAfter(recent)) {
                unfinished.add(m);
            }
        }
        list.sort(Comparator.comparing((Map<String, Object> m) -> (String) m.get("paidAt"),
                Comparator.nullsFirst(Comparator.naturalOrder())).reversed());

        long count = 0, amount = 0, refundedCount = 0, refundedAmount = 0, ungranted = 0;
        for (Map<String, Object> m : list) {
            int back = (int) m.get("refundedAmount");
            int net = (int) m.get("amount") - back;
            count++;
            amount += net;
            if ("REFUNDED".equals(m.get("status"))) {
                refundedCount++;
                refundedAmount += back;
            } else if (!(boolean) m.get("granted")) {
                ungranted++;
            }
            String at = (String) m.get("paidAt");
            Day d = at == null ? null : byDay.get(LocalDateTime.parse(at, DT).toLocalDate());
            if (d != null) {
                d.payCount++;
                d.payAmount += net;
            }
        }
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("count", count);
        out.put("amount", amount);
        out.put("refundedCount", refundedCount);
        out.put("refundedAmount", refundedAmount);
        out.put("ungranted", ungranted);
        out.put("list", list.subList(0, Math.min(PAY_ROWS, list.size())));
        out.put("unfinished", unfinished);
        out.put("unfinishedDays", UNFINISHED_DAYS);
        return out;
    }

    private static LocalDateTime kst(JsonNode millis) {
        long ms = millis.asLong(0);
        return ms <= 0 ? null : LocalDateTime.ofInstant(Instant.ofEpochMilli(ms), KST);
    }

    /** 서버 시간대로 저장된 시각을 한국 시간으로. */
    private static LocalDateTime kst(LocalDateTime t) {
        return t == null ? null : t.atZone(ZoneId.systemDefault()).withZoneSameInstant(KST).toLocalDateTime();
    }

    private static String format(LocalDateTime t) {
        return t == null ? null : t.format(DT);
    }

    private static String text(JsonNode n) {
        return n.isTextual() && !n.asText().isBlank() ? n.asText() : null;
    }

    private static String provider(String p) {
        return p == null ? "아이디" : "google".equals(p) ? "구글" : "kakao".equals(p) ? "카카오" : p;
    }
}
