package com.storyai.backend.ai.story;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.storyai.backend.domain.videojob.AgeGroup;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.function.Function;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.IntStream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class PageTranslatorTest {

    private static final ObjectMapper MAPPER = new ObjectMapper();
    private static final Pattern RANGE = Pattern.compile("Pages (\\d+) to (\\d+):");

    /** 페이지마다 서술 1개 + 대사 1개. */
    private static List<List<String>> korean(int n) {
        return IntStream.rangeClosed(1, n)
                .mapToObj(i -> List.of("소영이가 " + i + "번째 별을 찾았어요.", "\"찾았다!\"")).toList();
    }

    /** 프롬프트의 "Pages a to b"를 읽어 그 번호대로 번역을 돌려주는 가짜 LLM. */
    private static JsonNode answer(String prompt, int dropLast) {
        Matcher m = RANGE.matcher(prompt);
        assertThat(m.find()).isTrue();
        int from = Integer.parseInt(m.group(1)), to = Integer.parseInt(m.group(2));
        ObjectNode root = MAPPER.createObjectNode();
        root.put("title", "Soyoung and the Stars");
        root.putObject("names").put("소영", "Soyoung");
        ArrayNode pages = root.putArray("pages");
        for (int n = from; n <= to - dropLast; n++) {
            ObjectNode p = pages.addObject().put("n", n);
            p.putArray("segments").add("Soyoung found star number " + n + ".").add("\"Found it!\"");
        }
        return root;
    }

    @Test
    void translatesThirtySixPagesInChunksKeepingOrderSegmentsAndNames() {
        List<String> prompts = new ArrayList<>();
        Function<String, JsonNode> llm = p -> {
            prompts.add(p);
            return answer(p, 0);
        };

        BookTranslation t = PageTranslator.translate(korean(36), "소영이와 별", AgeGroup.AGE_5_6, llm);

        assertThat(t.titleEn()).isEqualTo("Soyoung and the Stars");
        assertThat(t.pages()).hasSize(36);
        assertThat(t.pages().get(0)).containsExactly("Soyoung found star number 1.", "\"Found it!\"");
        assertThat(t.text(35)).isEqualTo("Soyoung found star number 36. \"Found it!\"");
        assertThat(prompts).hasSize(3); // 12쪽씩 3묶음
        // 둘째 묶음부터는 앞에서 정한 이름 표기를 넘겨 통일한다.
        assertThat(prompts.get(0)).doesNotContain("소영 = Soyoung");
        assertThat(prompts.get(1)).contains("소영 = Soyoung");
        assertThat(prompts.get(2)).contains("[25.1] ").contains("[36.2] \"찾았다!\"");
    }

    @Test
    void retriesAChunkOnceWhenThePageCountIsWrong() {
        AtomicInteger calls = new AtomicInteger();
        Function<String, JsonNode> llm = p -> answer(p, calls.getAndIncrement() == 0 ? 1 : 0);

        BookTranslation t = PageTranslator.translate(korean(5), "제목", AgeGroup.AGE_3_4, llm);

        assertThat(t.pages()).hasSize(5);
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    void failsWhenTheCountStillMismatchesAfterRetry() {
        AtomicInteger calls = new AtomicInteger();
        Function<String, JsonNode> llm = p -> {
            calls.incrementAndGet();
            return answer(p, 1);
        };

        assertThatThrownBy(() -> PageTranslator.translate(korean(5), "제목", null, llm))
                .isInstanceOf(IllegalStateException.class);
        assertThat(calls.get()).isEqualTo(2);
    }

    @Test
    void aMissingTitleCountsAsAFailedAttempt() throws Exception {
        JsonNode noTitle = MAPPER.readTree("{\"pages\":[{\"n\":1,\"segments\":[\"Hello.\"]}]}");
        assertThatThrownBy(() -> PageTranslator.translate(List.of(List.of("안녕.")), "제목", null, p -> noTitle))
                .isInstanceOf(IllegalStateException.class);
    }

    @Test
    void mergedSegmentsCollapseToOneInsteadOfFailing() throws Exception {
        // 한국어는 조각 2개인데 모델이 1개로 합쳐 돌려준 경우: 본문은 살리고 조각은 통짜 1개로.
        JsonNode merged = MAPPER.readTree("{\"pages\":[{\"n\":1,\"segments\":[\"Soyoung smiled. \\\"Hi!\\\"\"]},"
                + "{\"n\":2,\"text\":\"Kongi barked.\"}]}");
        List<List<String>> out = PageTranslator.parseChunk(merged, 1,
                List.of(List.of("소영이가 웃었어요.", "\"안녕!\""), List.of("콩이가 짖었어요.")));
        assertThat(out.get(0)).containsExactly("Soyoung smiled. \"Hi!\"");
        assertThat(out.get(1)).containsExactly("Kongi barked.");
    }

    @Test
    void rejectsShiftedNumbersEmptyTextAndLeftoverKorean() throws Exception {
        List<List<String>> two = List.of(List.of("가"), List.of("나"));
        List<List<String>> one = List.of(List.of("가"));
        JsonNode shifted = MAPPER.readTree("{\"pages\":[{\"n\":2,\"segments\":[\"a\"]},{\"n\":3,\"segments\":[\"b\"]}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(shifted, 1, two)).isInstanceOf(IllegalStateException.class);

        JsonNode empty = MAPPER.readTree("{\"pages\":[{\"n\":1,\"segments\":[\" \"]}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(empty, 1, one)).isInstanceOf(IllegalStateException.class);

        JsonNode hangul = MAPPER.readTree("{\"pages\":[{\"n\":1,\"segments\":[\"Hello 소영\"]}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(hangul, 1, one)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void cleanTurnsTypographicPunctuationIntoAscii() {
        assertThat(PageTranslator.clean("“Wow…” said Mina—it’s `big`!  Yes"))
                .isEqualTo("\"Wow...\" said Mina - it's 'big'! Yes");
        assertThat(PageTranslator.clean(null)).isEmpty();
    }

    @Test
    void promptNumbersPagesAndPartsAndAsksForJsonOnly() {
        String p = StoryPrompts.translate(List.of(List.of("첫 장.", "\"안녕!\""), List.of("둘째\n장.")), 13, "제목",
                AgeGroup.AGE_7_8, "");
        assertThat(p).contains("[13.1] 첫 장.").contains("[13.2] \"안녕!\"").contains("[14.1] 둘째 장.")
                .contains("Pages 13 to 14:").contains("exactly 2 entries").contains("7~8세")
                .contains("\"segments\": [\"...\", \"\\\"...\\\"\"]");
    }
}
