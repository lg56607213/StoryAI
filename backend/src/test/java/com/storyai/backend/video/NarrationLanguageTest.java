package com.storyai.backend.video;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.NarrationSegment;
import com.storyai.backend.ai.voice.CloudTtsClient;
import com.storyai.backend.ai.voice.VoiceCasting;
import com.storyai.backend.ai.voice.VoiceStyle;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.NarrationLanguage;
import com.storyai.backend.domain.videojob.VideoJob;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 낭독 언어 선택 로직(실제 TTS 호출 없이). */
class NarrationLanguageTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private VideoJob job(BookLanguage book, NarrationLanguage narration) {
        return VideoJob.builder().theme("t").protagonistDescription("p")
                .bookLanguage(book).narrationLanguage(narration).build();
    }

    @Test
    void passesPerPage() {
        assertThat(NarrationLanguage.KO.englishPasses()).containsExactly(false);
        assertThat(NarrationLanguage.EN.englishPasses()).containsExactly(true);
        assertThat(NarrationLanguage.BOTH.englishPasses()).containsExactly(false, true); // 한국어 다음 영어
    }

    @Test
    void parseDefaultsToKoreanAndRejectsUnknownValues() {
        assertThat(NarrationLanguage.parse(null)).isEqualTo(NarrationLanguage.KO);
        assertThat(NarrationLanguage.parse(" ")).isEqualTo(NarrationLanguage.KO);
        assertThat(NarrationLanguage.parse("both")).isEqualTo(NarrationLanguage.BOTH);
        assertThatThrownBy(() -> NarrationLanguage.parse("JP")).isInstanceOf(IllegalArgumentException.class);
    }

    @Test
    void englishNarrationOnlyAppliesToBilingualBooks() {
        // 옛 주문(null)·한글 단독 책은 무엇이 저장돼 있든 한국어.
        assertThat(job(null, null).effectiveNarrationLanguage()).isEqualTo(NarrationLanguage.KO);
        assertThat(job(null, NarrationLanguage.EN).effectiveNarrationLanguage()).isEqualTo(NarrationLanguage.KO);
        assertThat(job(BookLanguage.KO, NarrationLanguage.BOTH).effectiveNarrationLanguage())
                .isEqualTo(NarrationLanguage.KO);
        assertThat(job(BookLanguage.KO_EN, null).effectiveNarrationLanguage()).isEqualTo(NarrationLanguage.KO);
        assertThat(job(BookLanguage.KO_EN, NarrationLanguage.EN).effectiveNarrationLanguage())
                .isEqualTo(NarrationLanguage.EN);
        assertThat(job(BookLanguage.KO_EN, NarrationLanguage.BOTH).effectiveNarrationLanguage())
                .isEqualTo(NarrationLanguage.BOTH);
        assertThat(job(null, null).isBilingualBook()).isFalse();
    }

    @Test
    void segmentsFollowTheLanguageAndKeepTheVoices() throws Exception {
        NarrationVideoService service = new NarrationVideoService(null, null, null, null, null, mapper, null, null, null);
        String ko = mapper.writeValueAsString(List.of(
                new NarrationSegment("narration", "", "narrator", "소영이가 웃었어요."),
                new NarrationSegment("dialogue", "콩이", "small_animal", "\"멍멍!\"")));
        String en = mapper.writeValueAsString(List.of(
                new NarrationSegment("narration", "", "narrator", "Soyoung smiled."),
                new NarrationSegment("dialogue", "콩이", "small_animal", "\"Woof woof!\"")));
        BookPage page = BookPage.builder().pageNumber(1).text("소영이가 웃었어요. \"멍멍!\"")
                .textEn("Soyoung smiled. \"Woof woof!\"").narrationJson(ko).narrationJsonEn(en).build();

        assertThat(service.segmentsFor(page, false)).extracting(NarrationSegment::text)
                .containsExactly("소영이가 웃었어요.", "\"멍멍!\"");
        assertThat(service.segmentsFor(page, true)).extracting(NarrationSegment::text)
                .containsExactly("Soyoung smiled.", "\"Woof woof!\"");
        assertThat(service.segmentsFor(page, true)).extracting(NarrationSegment::voice)
                .containsExactly("narrator", "small_animal");

        // 영어 조각이 없으면 영어 본문 전체를 내레이터가 읽고, 영어 본문도 없으면 건너뛴다.
        page.setNarrationJsonEn(null);
        assertThat(service.segmentsFor(page, true))
                .containsExactly(new NarrationSegment("narration", "", "narrator", "Soyoung smiled. \"Woof woof!\""));
        page.setTextEn(null);
        assertThat(service.segmentsFor(page, true)).isEmpty();
    }

    @Test
    void englishUsesEnUsVoicesForEveryRoleAndKoreanIsUnchanged() {
        for (String role : List.of("narrator", "hero", "child_girl", "child_boy", "small_animal", "big_animal",
                "elder", "fairy")) {
            assertThat(CloudTtsClient.voiceName(role, true)).as(role).startsWith("en-US-Neural2-");
            assertThat(CloudTtsClient.voiceName(role, false)).as(role).startsWith("ko-KR-Neural2-");
        }
        assertThat(CloudTtsClient.voiceName("unknown", true)).isEqualTo(CloudTtsClient.voiceName("narrator", true));
        assertThat(CloudTtsClient.voiceName(null, true)).isEqualTo(CloudTtsClient.voiceName("narrator", true));
        // 성별이 한국어 표와 맞는지: 남자아이·큰 동물·어른은 남성 음성(D·I·J), 나머지는 여성 음성.
        assertThat(List.of("child_boy", "big_animal", "elder")).allSatisfy(r ->
                assertThat(CloudTtsClient.voiceName(r, true)).matches("en-US-Neural2-[DIJ]"));
        assertThat(List.of("narrator", "hero", "child_girl", "small_animal", "fairy")).allSatisfy(r ->
                assertThat(CloudTtsClient.voiceName(r, true)).matches("en-US-Neural2-[CFGH]"));
    }

    @Test
    void geminiFallbackKeepsTheVoiceButGivesTheStyleInEnglish() {
        VoiceCasting casting = new VoiceCasting();
        VoiceStyle ko = casting.resolve("small_animal", "소영(주인공)", false);
        VoiceStyle en = casting.resolve("small_animal", "소영(주인공)", true);
        assertThat(en.voiceName()).isEqualTo(ko.voiceName());
        assertThat(en.style()).matches("[\\x20-\\x7E]+"); // 영어 지시문(한글 없음)
        assertThat(ko).isEqualTo(casting.resolve("small_animal", "소영(주인공)"));
    }
}
