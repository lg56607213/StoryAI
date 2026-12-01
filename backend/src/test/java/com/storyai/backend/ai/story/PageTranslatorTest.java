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

    private static List<String> korean(int n) {
        return IntStream.rangeClosed(1, n).mapToObj(i -> "소영이가 " + i + "번째 별을 찾았어요.").toList();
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
            pages.addObject().put("n", n).put("text", "Soyoung found star number " + n + ".");
        }
        return root;
    }

    @Test
    void translatesThirtySixPagesInChunksKeepingOrderAndNames() {
        List<String> prompts = new ArrayList<>();
        Function<String, JsonNode> llm = p -> {
            prompts.add(p);
            return answer(p, 0);
        };

        BookTranslation t = PageTranslator.translate(korean(36), "소영이와 별", AgeGroup.AGE_5_6, llm);

        assertThat(t.titleEn()).isEqualTo("Soyoung and the Stars");
        assertThat(t.pages()).hasSize(36);
        assertThat(t.pages().get(0)).isEqualTo("Soyoung found star number 1.");
        assertThat(t.pages().get(35)).isEqualTo("Soyoung found star number 36.");
        assertThat(prompts).hasSize(3); // 12쪽씩 3묶음
        // 둘째 묶음부터는 앞에서 정한 이름 표기를 넘겨 통일한다.
        assertThat(prompts.get(0)).doesNotContain("소영 = Soyoung");
        assertThat(prompts.get(1)).contains("소영 = Soyoung");
        assertThat(prompts.get(2)).contains("[25] ").contains("[36] ");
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
    void rejectsShiftedNumbersEmptyTextAndLeftoverKorean() throws Exception {
        JsonNode shifted = MAPPER.readTree("{\"pages\":[{\"n\":2,\"text\":\"a\"},{\"n\":3,\"text\":\"b\"}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(shifted, 1, 2)).isInstanceOf(IllegalStateException.class);

        JsonNode empty = MAPPER.readTree("{\"pages\":[{\"n\":1,\"text\":\" \"}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(empty, 1, 1)).isInstanceOf(IllegalStateException.class);

        JsonNode hangul = MAPPER.readTree("{\"pages\":[{\"n\":1,\"text\":\"Hello 소영\"}]}");
        assertThatThrownBy(() -> PageTranslator.parseChunk(hangul, 1, 1)).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void cleanTurnsTypographicPunctuationIntoAscii() {
        assertThat(PageTranslator.clean("“Wow…” said Mina—it’s `big`!  Yes"))
                .isEqualTo("\"Wow...\" said Mina - it's 'big'! Yes");
        assertThat(PageTranslator.clean(null)).isEmpty();
    }

    @Test
    void promptNumbersPagesAndAsksForJsonOnly() {
        String p = StoryPrompts.translate(List.of("첫 장.", "둘째\n장."), 13, "제목", AgeGroup.AGE_7_8, "");
        assertThat(p).contains("[13] 첫 장.").contains("[14] 둘째 장.").contains("Pages 13 to 14:")
                .contains("exactly 2 entries").contains("7~8세");
    }
}
