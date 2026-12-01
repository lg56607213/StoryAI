package com.storyai.backend.video;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.GeminiClient;
import com.storyai.backend.ai.story.NarrationSegment;
import com.storyai.backend.ai.voice.CloudTtsClient;
import com.storyai.backend.ai.voice.VoiceCasting;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.NarrationLanguage;
import com.storyai.backend.domain.videojob.VideoJob;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * 실제 음성 합성으로 "둘 다"(한국어 → 영어) 낭독 한 쪽을 만들어 보는 수동 점검용 테스트(비용 발생 — 평소에는 건너뛴다).
 * 실행: STORYAI_LIVE_NARRATION=1, GEMINI_API_KEY 환경변수를 주고 이 테스트만 돌린다. 결과 WAV는 build/live-narration 에 남는다.
 */
@EnabledIfEnvironmentVariable(named = "STORYAI_LIVE_NARRATION", matches = "1")
class LiveNarrationTest {

    @Test
    void narratesOnePageInKoreanThenEnglish() throws Exception {
        String key = System.getenv("GEMINI_API_KEY");
        assertThat(key).as("GEMINI_API_KEY").isNotBlank();
        ObjectMapper mapper = new ObjectMapper();
        GeminiClient gemini = new GeminiClient(key, "gemini-flash-latest", "unused",
                System.getenv().getOrDefault("GEMINI_TTS_MODEL", "gemini-2.5-flash-preview-tts"), mapper);
        // 운영과 같은 구성: Cloud TTS 를 먼저 시도하고 실패하면 Gemini 음성으로 넘어간다.
        CloudTtsClient cloudTts = new CloudTtsClient(key, true, mapper);
        NarrationVideoService service = new NarrationVideoService(null, null, gemini, new VoiceCasting(),
                null, mapper, null, cloudTts, null);
        ReflectionTestUtils.setField(service, "gapMs", 350);
        ReflectionTestUtils.setField(service, "languageGapMs", 900);
        ReflectionTestUtils.setField(service, "ttsThrottleMs", 1500);

        String ko = mapper.writeValueAsString(List.of(
                new NarrationSegment("narration", "", "narrator", "강아지 콩이가 꼬리를 살랑살랑 흔들었어요."),
                new NarrationSegment("dialogue", "콩이", "small_animal", "\"멍멍! 오늘은 뭐 하고 놀까?\""),
                new NarrationSegment("narration", "", "narrator", "소영이는 까르르 웃었어요.")));
        String en = mapper.writeValueAsString(List.of(
                new NarrationSegment("narration", "", "narrator", "Kongi the puppy wagged his tail happily."),
                new NarrationSegment("dialogue", "콩이", "small_animal", "\"Woof, woof! What should we play today?\""),
                new NarrationSegment("narration", "", "narrator", "Soyoung giggled with joy.")));
        BookPage page = BookPage.builder().pageNumber(2).narrationJson(ko).narrationJsonEn(en).build();

        Path dir = Files.createDirectories(Path.of("build", "live-narration"));
        for (NarrationLanguage lang : new NarrationLanguage[]{NarrationLanguage.KO, NarrationLanguage.BOTH}) {
            VideoJob job = VideoJob.builder().theme("t").protagonistDescription("여자아이")
                    .bookLanguage(BookLanguage.KO_EN).narrationLanguage(lang).build();
            long t0 = System.nanoTime();
            byte[] wav = (byte[]) ReflectionTestUtils.invokeMethod(service, "buildPageAudio", page, job);
            assertThat(wav).as(lang + " 음성").isNotNull();
            int rate = java.nio.ByteBuffer.wrap(wav, 24, 4).order(java.nio.ByteOrder.LITTLE_ENDIAN).getInt();
            double seconds = (wav.length - 44) / 2.0 / rate;
            Files.write(dir.resolve("page-" + lang + ".wav"), wav);
            System.out.printf("LIVE %s seconds=%.1f rate=%d tookMs=%d%n", lang, seconds, rate,
                    (System.nanoTime() - t0) / 1_000_000);
        }
    }
}
