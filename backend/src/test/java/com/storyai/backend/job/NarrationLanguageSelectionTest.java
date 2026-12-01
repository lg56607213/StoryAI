package com.storyai.backend.job;

import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.NarrationLanguage;
import com.storyai.backend.domain.videojob.VideoJob;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** 구매 확정 때 낭독 언어 검증: 한국어 또는 둘 다만 고를 수 있고, 둘 다는 "한글·영어 책 + 영상 포함 구매"에서만. */
class NarrationLanguageSelectionTest {

    private VideoJob job(BookLanguage book) {
        return VideoJob.builder().theme("t").protagonistDescription("p").bookLanguage(book).build();
    }

    @Test
    void bilingualBookWithVideoMayChooseKoreanOrBoth() {
        VideoJob job = job(BookLanguage.KO_EN);
        assertThat(VideoJobService.resolveNarrationLanguage(job, true, null)).isEqualTo(NarrationLanguage.KO);
        assertThat(VideoJobService.resolveNarrationLanguage(job, true, "KO")).isEqualTo(NarrationLanguage.KO);
        assertThatThrownBy(() -> VideoJobService.resolveNarrationLanguage(job, true, "EN"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThat(VideoJobService.resolveNarrationLanguage(job, true, "BOTH")).isEqualTo(NarrationLanguage.BOTH);
    }

    @Test
    void koreanOnlyBookCannotChooseEnglishNarration() {
        for (BookLanguage book : new BookLanguage[]{null, BookLanguage.KO}) {
            VideoJob job = job(book);
            assertThat(VideoJobService.resolveNarrationLanguage(job, true, null)).isEqualTo(NarrationLanguage.KO);
            assertThatThrownBy(() -> VideoJobService.resolveNarrationLanguage(job, true, "EN"))
                    .isInstanceOf(IllegalArgumentException.class);
            assertThatThrownBy(() -> VideoJobService.resolveNarrationLanguage(job, true, "BOTH"))
                    .isInstanceOf(IllegalArgumentException.class);
        }
    }

    @Test
    void withoutVideoThereIsNothingToChoose() {
        VideoJob job = job(BookLanguage.KO_EN);
        assertThat(VideoJobService.resolveNarrationLanguage(job, false, "KO")).isEqualTo(NarrationLanguage.KO);
        assertThatThrownBy(() -> VideoJobService.resolveNarrationLanguage(job, false, "EN"))
                .isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> VideoJobService.resolveNarrationLanguage(job, true, "XX"))
                .isInstanceOf(IllegalArgumentException.class);
    }
}
