package com.storyai.backend.workflow.handler;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.storyai.backend.ai.story.BookPageDraft;
import com.storyai.backend.ai.story.BookTranslation;
import com.storyai.backend.ai.story.NarrationSegment;
import com.storyai.backend.ai.story.StoryGenerator;
import com.storyai.backend.domain.bookpage.BookPage;
import com.storyai.backend.domain.bookpage.BookPageRepository;
import com.storyai.backend.domain.videojob.BookLanguage;
import com.storyai.backend.domain.videojob.OutputType;
import com.storyai.backend.domain.videojob.VideoJob;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.List;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicBoolean;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * 페이지 구성 단계의 영어 번역.
 * - 영어를 고르지 않은 책: 번역을 부르지 않고 예전과 똑같이 저장.
 * - 영어를 고른 책: 본문·낭독 조각·제목을 저장하고, 끝내 실패하면 단계를 실패시킨다(한글만 내보내지 않음).
 */
class PagePlanningTranslationTest {

    private final BookPageRepository repo = mock(BookPageRepository.class);
    private final StoryGenerator generator = mock(StoryGenerator.class);
    private final ObjectMapper mapper = new ObjectMapper();

    private PagePlanningStepHandler handler(int budgetSeconds) {
        when(repo.findByVideoJobIdOrderByPageNumberAsc(any())).thenReturn(List.of());
        when(generator.isAvailable()).thenReturn(true);
        when(generator.pages(any(), any(), any(), any(), any(), anyInt())).thenReturn(List.of(
                new BookPageDraft("소영이가 웃었어요. \"안녕!\"", "scene 1", "everyday", List.of(
                        new NarrationSegment("narration", "", "narrator", "소영이가 웃었어요."),
                        new NarrationSegment("dialogue", "소영", "hero", "\"안녕!\""))),
                new BookPageDraft("콩이가 멍멍 짖었어요.", "scene 2", "costume")));
        BookTranslationService service = new BookTranslationService(generator, mapper);
        ReflectionTestUtils.setField(service, "translateBudgetSeconds", budgetSeconds);
        return new PagePlanningStepHandler(repo, generator, mapper, service);
    }

    private VideoJob job(BookLanguage language) {
        return VideoJob.builder().id(7L).outputType(OutputType.BOOK).theme("숲").protagonistDescription("소영")
                .bookPages(2).bookLanguage(language).generatedTitle("소영이와 콩이").generatedTitleEn("Old Title")
                .build();
    }

    @SuppressWarnings("unchecked")
    private List<BookPage> saved() {
        ArgumentCaptor<List<BookPage>> cap = ArgumentCaptor.forClass(List.class);
        verify(repo, times(1)).saveAll(cap.capture());
        return cap.getValue();
    }

    @Test
    void koreanOnlyBookNeverCallsTheTranslator() {
        for (BookLanguage lang : new BookLanguage[]{null, BookLanguage.KO}) {
            org.mockito.Mockito.reset(repo, generator);
            PagePlanningStepHandler h = handler(30);
            VideoJob job = job(lang);

            h.execute(job);

            verify(generator, never()).translatePages(any(), any(), any());
            List<BookPage> pages = saved();
            assertThat(pages).extracting(BookPage::getText)
                    .containsExactly("소영이가 웃었어요. \"안녕!\"", "콩이가 멍멍 짖었어요.");
            assertThat(pages).extracting(BookPage::getTextEn).containsOnlyNulls();
            assertThat(pages).extracting(BookPage::getNarrationJsonEn).containsOnlyNulls();
            assertThat(job.getGeneratedTitleEn()).isNull();
        }
    }

    @Test
    void bilingualBookStoresEnglishTextSegmentsAndTitle() throws Exception {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any())).thenReturn(new BookTranslation("Soyoung and Kongi",
                List.of(List.of("Soyoung smiled.", "\"Hi!\""), List.of("Kongi barked, woof woof."))));
        VideoJob job = job(BookLanguage.KO_EN);

        h.execute(job);

        // 번역기에는 페이지별 낭독 조각이 넘어간다(조각 없는 페이지는 본문 전체 1개).
        verify(generator).translatePages(
                List.of(List.of("소영이가 웃었어요.", "\"안녕!\""), List.of("콩이가 멍멍 짖었어요.")),
                "소영이와 콩이", null);
        List<BookPage> pages = saved();
        assertThat(pages).extracting(BookPage::getTextEn)
                .containsExactly("Soyoung smiled. \"Hi!\"", "Kongi barked, woof woof.");
        // 영어 낭독 조각: 화자·목소리는 한국어와 같고 문구만 영어.
        List<NarrationSegment> en = mapper.readValue(pages.get(0).getNarrationJsonEn(),
                mapper.getTypeFactory().constructCollectionType(List.class, NarrationSegment.class));
        assertThat(en).containsExactly(
                new NarrationSegment("narration", "", "narrator", "Soyoung smiled."),
                new NarrationSegment("dialogue", "소영", "hero", "\"Hi!\""));
        assertThat(job.getGeneratedTitleEn()).isEqualTo("Soyoung and Kongi");
    }

    @Test
    void mergedSegmentsKeepTheTextButDropPerVoiceNarrationForThatPage() {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any())).thenReturn(new BookTranslation("T",
                List.of(List.of("Soyoung smiled. \"Hi!\""), List.of("Kongi barked."))));

        h.execute(job(BookLanguage.KO_EN));

        List<BookPage> pages = saved();
        assertThat(pages.get(0).getTextEn()).isEqualTo("Soyoung smiled. \"Hi!\"");
        assertThat(pages.get(0).getNarrationJsonEn()).isNull();
        assertThat(pages.get(1).getNarrationJsonEn()).isNotNull();
    }

    @Test
    void bilingualBookFailsTheStepWhenTranslationKeepsFailing() {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any())).thenThrow(new IllegalStateException("boom"));

        assertThatThrownBy(() -> h.execute(job(BookLanguage.KO_EN)))
                .isInstanceOf(IllegalStateException.class)
                .hasMessage(BookTranslationService.FAILURE_MESSAGE);

        verify(generator, times(2)).translatePages(any(), any(), any()); // 예산 안에서 한 번 더 시도
        verify(repo, never()).saveAll(any());                            // 한글만 저장해 내보내지 않는다
    }

    @Test
    void bilingualBookSucceedsOnTheSecondWholeAttempt() {
        PagePlanningStepHandler h = handler(30);
        when(generator.translatePages(any(), any(), any()))
                .thenThrow(new IllegalStateException("temporary"))
                .thenReturn(new BookTranslation("T", List.of(List.of("A.", "\"B\""), List.of("C."))));

        h.execute(job(BookLanguage.KO_EN));

        assertThat(saved()).extracting(BookPage::getTextEn).containsExactly("A. \"B\"", "C.");
    }

    @Test
    void givesUpAfterTheTimeBudgetAndInterruptsTheTranslation() throws Exception {
        PagePlanningStepHandler h = handler(1);
        AtomicBoolean interrupted = new AtomicBoolean();
        CountDownLatch done = new CountDownLatch(1);
        when(generator.translatePages(any(), any(), any())).thenAnswer(inv -> {
            try {
                Thread.sleep(60_000); // 멈춰 버린 AI 호출
            } catch (InterruptedException e) {
                interrupted.set(true);
            } finally {
                done.countDown();
            }
            throw new IllegalStateException("interrupted");
        });

        long t0 = System.nanoTime();
        assertThatThrownBy(() -> h.execute(job(BookLanguage.KO_EN)))
                .hasMessage(BookTranslationService.FAILURE_MESSAGE);
        long ms = (System.nanoTime() - t0) / 1_000_000;

        assertThat(ms).isLessThan(10_000);
        assertThat(done.await(5, TimeUnit.SECONDS)).isTrue();
        assertThat(interrupted).isTrue();
    }
}
