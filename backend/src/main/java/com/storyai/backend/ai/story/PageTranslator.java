package com.storyai.backend.ai.story;

import com.fasterxml.jackson.databind.JsonNode;
import com.storyai.backend.domain.videojob.AgeGroup;

import java.util.ArrayList;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * 한국어 페이지 문구를 영어로 옮기는 공통 로직. Claude·Gemini 생성기가 같은 프롬프트·검증을 쓰도록 단일 소스로 둔다.
 *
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
     * @param llm 프롬프트를 받아 JSON 트리를 돌려주는 호출(Claude 또는 Gemini)
     * @throws IllegalStateException 재시도 후에도 개수가 안 맞거나 빈 번역이 있을 때
     */
    public static BookTranslation translate(List<String> koreanTexts, String title, AgeGroup ageGroup,
                                            Function<String, JsonNode> llm) {
        AgeGroup ag = ageGroup != null ? ageGroup : AgeGroup.AGE_5_6;
        List<String> out = new ArrayList<>(koreanTexts.size());
        Map<String, String> names = new LinkedHashMap<>();
        String titleEn = "";

        for (int from = 0; from < koreanTexts.size(); from += CHUNK) {
            List<String> chunk = koreanTexts.subList(from, Math.min(koreanTexts.size(), from + CHUNK));
            String prompt = StoryPrompts.translate(chunk, from + 1, title, ag, formatNames(names));

            List<String> translated = null;
            RuntimeException last = null;
            for (int attempt = 0; attempt < ATTEMPTS && translated == null; attempt++) {
                // 호출부(페이지 구성 단계)가 시간 예산을 넘겨 중단시켰으면 더 시도하지 않는다.
                if (Thread.currentThread().isInterrupted()) {
                    throw new IllegalStateException("영어 번역이 중단됨(시간 초과)");
                }
                try {
                    JsonNode json = llm.apply(prompt);
                    List<String> parsed = parseChunk(json, from + 1, chunk.size());
                    if (titleEn.isEmpty()) {
                        // 영어 제목은 표지·속표지에 쓰이고, 화면에서 "한글·영어 책" 여부를 알리는 값이라 반드시 있어야 한다.
                        titleEn = clean(json.path("title").asText(""));
                        if (titleEn.isEmpty() || containsHangul(titleEn)) {
                            titleEn = "";
                            throw new IllegalStateException("영어 제목이 없음");
                        }
                    }
                    translated = parsed;
                    Iterator<Map.Entry<String, JsonNode>> it = json.path("names").properties().iterator();
                    while (it.hasNext()) {
                        Map.Entry<String, JsonNode> e = it.next();
                        String v = clean(e.getValue().asText(""));
                        if (!e.getKey().isBlank() && !v.isEmpty()) {
                            names.putIfAbsent(e.getKey().strip(), v);
                        }
                    }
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

    /** 응답의 pages를 번호 순으로 검증하며 꺼낸다. 개수·번호가 어긋나거나 빈 문구·한글이 섞이면 예외. */
    static List<String> parseChunk(JsonNode json, int firstNumber, int expected) {
        JsonNode arr = json.path("pages");
        if (!arr.isArray() || arr.size() != expected) {
            throw new IllegalStateException("번역 페이지 수 불일치: 기대 %d, 응답 %d".formatted(
                    expected, arr.isArray() ? arr.size() : 0));
        }
        List<String> list = new ArrayList<>(expected);
        for (int i = 0; i < expected; i++) {
            JsonNode p = arr.get(i);
            // 번호가 있으면 순서 검증(없으면 배열 순서를 신뢰).
            if (p.has("n") && p.path("n").asInt(-1) != firstNumber + i) {
                throw new IllegalStateException("번역 페이지 번호 불일치: 기대 %d, 응답 %s".formatted(
                        firstNumber + i, p.path("n").asText()));
            }
            String text = clean(p.isTextual() ? p.asText("") : p.path("text").asText(""));
            if (text.isEmpty()) {
                throw new IllegalStateException("번역이 비어 있음: 페이지 " + (firstNumber + i));
            }
            if (containsHangul(text)) {
                throw new IllegalStateException("번역에 한글이 남아 있음: 페이지 " + (firstNumber + i));
            }
            list.add(text);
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
