package com.storyai.backend.ai.story;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.domain.videojob.AgeGroup;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * 한국어 페이지 문구를 영어로 옮기는 공통 로직. Claude·Gemini 생성기가 같은 프롬프트·검증을 쓰도록 단일 소스로 둔다.
 *
 * 페이지는 낭독 조각(서술/대사) 단위로 넘기고 같은 단위로 돌려받는다 → 영어 낭독에서도 인물별 목소리를 쓸 수 있다.
 * 36페이지를 한 번에 보내면 응답이 길어져 페이지가 빠지거나 합쳐질 위험이 커지므로 CHUNK 페이지씩 나눠 보낸다.
 * 묶음마다 페이지 번호를 붙여 돌려받아 개수·순서를 검증하고, 어긋나면 그 묶음만 한 번 더 시도한다.
 * 이름 표기는 앞 묶음에서 정한 것을 다음 묶음 프롬프트에 넘겨 책 전체에서 통일한다.
 */
public final class PageTranslator {

    /** 한 번에 번역할 페이지 수. 영어 12페이지는 2천 토큰 안팎이라 max_tokens(8192)에 한참 못 미친다. */
    static final int CHUNK = 12;
    private static final int ATTEMPTS = 2;

    private PageTranslator() {
    }

    /**
     * @param koreanPages 페이지별 낭독 조각 문구(조각이 없으면 본문 전체 1개)
     * @param llm         프롬프트를 받아 JSON 트리를 돌려주는 호출(Claude 또는 Gemini)
     * @throws IllegalStateException 재시도 후에도 페이지 수가 안 맞거나 빈 번역이 있을 때
     */
    public static BookTranslation translate(List<List<String>> koreanPages, String title, AgeGroup ageGroup,
                                            Function<String, JsonNode> llm) {
        AgeGroup ag = ageGroup != null ? ageGroup : AgeGroup.AGE_5_6;
        List<List<String>> out = new ArrayList<>(koreanPages.size());
        Map<String, String> names = new LinkedHashMap<>();
        String titleEn = "";

        for (int from = 0; from < koreanPages.size(); from += CHUNK) {
            List<List<String>> chunk = koreanPages.subList(from, Math.min(koreanPages.size(), from + CHUNK));
            String prompt = StoryPrompts.translate(chunk, from + 1, title, ag, formatNames(names));

            List<List<String>> translated = null;
            RuntimeException last = null;
            for (int attempt = 0; attempt < ATTEMPTS && translated == null; attempt++) {
                // 호출부가 시간 예산을 넘겨 중단시켰으면 더 시도하지 않는다.
                if (Thread.currentThread().isInterrupted()) {
                    throw new IllegalStateException("영어 번역이 중단됨(시간 초과)");
                }
                try {
                    JsonNode json = llm.apply(prompt);
                    List<List<String>> parsed = parseChunk(json, from + 1, chunk);
                    if (titleEn.isEmpty()) {
                        // 영어 제목은 표지·속표지에 쓰이므로 반드시 있어야 한다.
                        String t = clean(json.path("title").asText(""));
                        if (t.isEmpty() || containsHangul(t)) {
                            throw new IllegalStateException("영어 제목이 없음");
                        }
                        titleEn = t;
                    }
                    for (Map.Entry<String, JsonNode> e : json.path("names").properties()) {
                        String v = clean(e.getValue().asText(""));
                        if (!e.getKey().isBlank() && !v.isEmpty()) {
                            names.putIfAbsent(e.getKey().strip(), v);
                        }
                    }
                    translated = parsed;
                } catch (RuntimeException e) {
                    last = e;
                }
            }
            if (translated == null) {
                throw new IllegalStateException("영어 번역 실패(페이지 %d~%d): %s".formatted(
                        from + 1, from + chunk.size(), last != null ? last.getMessage() : "알 수 없음"), last);
            }
            out.addAll(translated);
        }
        return new BookTranslation(titleEn, List.copyOf(out));
    }

    /**
     * 응답의 pages를 번호 순으로 검증하며 꺼낸다. 페이지 수·번호가 어긋나거나 빈 문구·한글이 섞이면 예외.
     * 한 페이지의 조각 수가 한국어와 다르면(모델이 합치거나 쪼갬) 실패로 보지 않고 통짜 1개로 합친다 —
     * 인쇄 본문은 그대로 쓸 수 있고, 낭독만 그 페이지를 내레이터 한 목소리로 읽게 된다.
     */
    static List<List<String>> parseChunk(JsonNode json, int firstNumber, List<List<String>> korean) {
        int expected = korean.size();
        JsonNode arr = json.path("pages");
        if (!arr.isArray() || arr.size() != expected) {
            throw new IllegalStateException("번역 페이지 수 불일치: 기대 %d, 응답 %d".formatted(
                    expected, arr.isArray() ? arr.size() : 0));
        }
        List<List<String>> list = new ArrayList<>(expected);
        for (int i = 0; i < expected; i++) {
            JsonNode p = arr.get(i);
            int number = firstNumber + i;
            // 번호가 있으면 순서 검증(없으면 배열 순서를 신뢰).
            if (p.has("n") && p.path("n").asInt(-1) != number) {
                throw new IllegalStateException("번역 페이지 번호 불일치: 기대 %d, 응답 %s".formatted(
                        number, p.path("n").asText()));
            }
            List<String> segs = new ArrayList<>();
            if (p.path("segments").isArray()) {
                for (JsonNode s : p.path("segments")) {
                    String t = clean(s.isTextual() ? s.asText("") : s.path("text").asText(""));
                    if (!t.isEmpty()) {
                        segs.add(t);
                    }
                }
            }
            if (segs.isEmpty()) {
                String t = clean(p.isTextual() ? p.asText("") : p.path("text").asText(""));
                if (!t.isEmpty()) {
                    segs.add(t);
                }
            }
            if (segs.isEmpty()) {
                throw new IllegalStateException("번역이 비어 있음: 페이지 " + number);
            }
            if (segs.stream().anyMatch(PageTranslator::containsHangul)) {
                throw new IllegalStateException("번역에 한글이 남아 있음: 페이지 " + number);
            }
            if (segs.size() != korean.get(i).size()) {
                segs = List.of(String.join(" ", segs));
            }
            list.add(List.copyOf(segs));
        }
        return list;
    }

    /** 인쇄 폰트에 없는 문장부호를 ASCII로 바꾸고 공백을 정리한다(PDF 조판에서도 한 번 더 걸러낸다). */
    public static String clean(String s) {
        if (s == null) {
            return "";
        }
        String t = s
                .replace("—", " - ").replace("–", "-").replace("−", "-")
                .replace("…", "...")
                .replace('‘', '\'').replace('’', '\'').replace('‚', '\'').replace('`', '\'')
                .replace('´', '\'')
                .replace('“', '"').replace('”', '"').replace('„', '"')
                .replace(' ', ' ');
        return t.replaceAll("\\s+", " ").strip();
    }

    private static boolean containsHangul(String s) {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if ((c >= 0xAC00 && c <= 0xD7A3) || (c >= 0x3131 && c <= 0x318E)) {
                return true;
            }
        }
        return false;
    }

    private static String formatNames(Map<String, String> names) {
        if (names.isEmpty()) {
            return "";
        }
        StringBuilder sb = new StringBuilder();
        names.forEach((k, v) -> {
            if (sb.length() > 0) {
                sb.append(", ");
            }
            sb.append(k).append(" = ").append(v);
        });
        return sb.toString();
    }
}
